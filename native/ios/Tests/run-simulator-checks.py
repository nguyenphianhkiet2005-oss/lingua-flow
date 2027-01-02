"""Run independent, disposable simulator checks without hiding failures.

A consent/Accessibility failure must not discard the offline learner evidence.
No permission grants, retry-to-green, or reuse of learner data.
"""
import json
import os
import pathlib
import signal
import subprocess
import sys
import tempfile
import time
import unittest


class SimulatorBudget:
    """Keep the whole simulator stage inside the existing job limit.

    No extra runner minutes; a budget exhaustion is a failed/unrun stage,
    never a successful or retried learner assertion.
    """
    def __init__(self, deadline=None, now=time.time):
        self.deadline = deadline
        self.now = now

    def remaining(self):
        return None if self.deadline is None else max(0, self.deadline - self.now())

    def timeout(self, requested=None):
        limit = 120 if requested is None else requested
        if self.deadline is not None:
            remaining = self.remaining()
            if remaining <= 0:
                raise subprocess.TimeoutExpired(["native simulator job budget"], limit)
            limit = min(limit, remaining)
        return limit


def retain_files_picker_screenshots(source, destination):
    """Retain only named failure attachments from the authored Files test."""
    source = pathlib.Path(source)
    allowed = ("LF-import-audio", "LF-import-oversized", "LF-import-English", "LF-import-Vietnamese")
    manifest = json.loads((source / "manifest.json").read_text())
    for test in manifest:
        if "FilesImportUITests/testActualFilesImportRejectsOversizeAndRestoresBilingualLesson" not in test.get("testIdentifier", ""):
            continue
        for entry in test.get("attachments", []):
            name = entry.get("suggestedHumanReadableName", "")
            for stem in allowed:
                prefix = "Files-picker-still-present-" + stem
                if not (name == prefix or name.startswith(prefix + "_") or name == prefix + ".png"):
                    continue
                filename = entry.get("exportedFileName", "")
                if not filename or pathlib.Path(filename).name != filename:
                    raise ValueError("Invalid picker screenshot path")
                item = source / filename
                if item.is_symlink() or not item.is_file() or item.stat().st_size > 8 * 1024 * 1024:
                    raise ValueError("Missing or oversized picker screenshot")
                data = item.read_bytes()
                if not data.startswith(bytes.fromhex("89504e470d0a1a0a")):
                    raise ValueError("Expected picker PNG")
                out = pathlib.Path(destination)
                out.mkdir(parents=True, exist_ok=True)
                (out / (prefix + ".png")).write_bytes(data)

def stage_journal(path):
    """Record only test stage names/status/times, not commands or learner data."""
    if path is None:
        return lambda name, status: None
    target = pathlib.Path(path)
    with target.open("x", encoding="utf-8"):
        pass

    def record(name, status):
        with target.open("a", encoding="utf-8") as handle:
            handle.write(json.dumps({"stage": name, "status": status, "time": time.time()}) + "\n")
    return record


def collect_fixture_diagnostics(sim):
    # Diagnostic transport must not mask the result of the actual assertion.
    try:
        result = sim("spawn", "log", "show", "--last", "20m", "--style", "compact",
                     "--predicate", 'subsystem == "org.linguaflow.candidate.diagnostics"',
                     check=False, timeout=30)
        if result is not None and result.returncode:
            print("NATIVE_DIAGNOSTICS_UNAVAILABLE", result.returncode, flush=True)
    except subprocess.TimeoutExpired:
        print("NATIVE_DIAGNOSTICS_TIMEOUT", flush=True)


def run_stages(stages, recover, run_log=print, checkpoint=lambda name, status: None,
               host_only=(), requires_success=None, before_stage=lambda name: None,
               budget=None):
    """Keep every failure; only simulator failures require simulator recovery."""
    failures = []
    passed = set()
    requires_success = requires_success or {}
    for index, (name, action) in enumerate(stages):
        # Never start a mandatory UI stage with just enough time to issue a
        # doomed simctl command. This is missing evidence, not a product
        # assertion failure or a successful skip. Preserve every unrun gate.
        seconds_left = budget.remaining() if budget is not None else None
        if seconds_left is not None and seconds_left < 5:
            for remaining, _ in stages[index:]:
                checkpoint(remaining, "not_run")
                failures.append(f"{remaining} (not run)")
                run_log(f"NATIVE_STAGE_NOT_RUN {remaining}: global simulator budget exhausted")
            break
        before_stage(name)
        if name in requires_success and requires_success[name] not in passed:
            checkpoint(name, "not_run")
            failures.append(f"{name} (not run)")
            run_log(f"NATIVE_STAGE_NOT_RUN {name}: prerequisite did not pass")
            continue
        checkpoint(name, "started")
        run_log(f"NATIVE_STAGE_STARTED {name}")
        try:
            action()
        except (subprocess.CalledProcessError, subprocess.TimeoutExpired) as error:
            checkpoint(name, "failed")
            run_log(f"NATIVE_STAGE_FAILED {name}: {error}")
            failures.append(name)
            if index + 1 < len(stages) and name not in host_only:
                try:
                    checkpoint("simulator recovery", "started")
                    recover()
                    checkpoint("simulator recovery", "passed")
                except (subprocess.CalledProcessError, subprocess.TimeoutExpired) as recovery_error:
                    checkpoint("simulator recovery", "failed")
                    for remaining, _ in stages[index + 1:]:
                        checkpoint(remaining, "not_run")
                    run_log(f"NATIVE_SIMULATOR_RECOVERY_FAILED: {recovery_error}")
                    failures.append("simulator recovery")
                    failures.extend(f"{remaining} (not run)" for remaining, _ in stages[index + 1:])
                    break
        else:
            passed.add(name)
            checkpoint(name, "passed")
            run_log(f"NATIVE_STAGE_PASSED {name}")
    return failures


def run_test_command(args, timeout):
    """Limit a whole xcodebuild stage, including stuck AX queries.

    The process group belongs only to this disposable CI command. Keep timeout
    as failure, reap the direct child, and let the stage recovery reboot before
    running another independent test.
    """
    with subprocess.Popen(args, start_new_session=True) as process:
        try:
            code = process.wait(timeout=timeout)
        except subprocess.TimeoutExpired:
            try:
                os.killpg(process.pid, signal.SIGKILL)
            except ProcessLookupError:
                pass
            process.wait()
            raise
        if code:
            raise subprocess.CalledProcessError(code, args)


def device_state(device_list, udid):
    """Only inspect the selected, available disposable device."""
    matches = [device for devices in device_list["devices"].values()
               for device in devices if device.get("udid") == udid and device.get("isAvailable")]
    if len(matches) != 1 or matches[0].get("state") not in ("Shutdown", "Booted", "Booting"):
        raise subprocess.CalledProcessError(1, ["unexpected simulator state", udid])
    return matches[0]["state"]


def query_device_state(udid, check_output=subprocess.check_output, pause=time.sleep,
                       budget=None):
    """A read-only CoreSimulator query can stall while SpringBoard warms up.

    Retry only the observed subprocess timeout, with a strict total bound.
    Never infer Booted from bootstatus alone or retry a failed learner test.
    """
    command = ["xcrun", "simctl", "list", "devices", "available", "-j"]
    for attempt, timeout in enumerate((45, 90, 90), start=1):
        try:
            output = check_output(command, text=True, timeout=budget.timeout(timeout) if budget else timeout)
        except subprocess.TimeoutExpired:
            print(f"NATIVE_SIMULATOR_STATE_QUERY_TIMEOUT {attempt}/3", flush=True)
            if attempt == 3:
                raise
            # Do not sleep or retry when the overall job budget is exhausted.
            pause(budget.timeout(5) if budget else 5)
        else:
            return device_state(json.loads(output), udid)


def ensure_booted(read_state, sim, status_timeout=600):
    state = read_state()
    if state == "Booted":
        return
    if state == "Shutdown":
        print("NATIVE_SIMULATOR_START_FROM_SHUTDOWN", flush=True)
        sim("boot", timeout=90)
    elif state != "Booting":
        raise subprocess.CalledProcessError(1, ["unexpected simulator state", state])
    sim("bootstatus", "-b", timeout=status_timeout)
    if read_state() != "Booted":
        raise subprocess.CalledProcessError(1, ["simulator did not become Booted"])


def recover_device(read_state, sim):
    state = read_state()
    if state in ("Booted", "Booting"):
        try:
            sim("shutdown", timeout=90)
        except subprocess.CalledProcessError:
            # A system shutdown can race this command. Suppress only after a
            # fresh observation confirms Shutdown, never a failed UI stage.
            if read_state() != "Shutdown":
                raise
    elif state != "Shutdown":
        raise subprocess.CalledProcessError(1, ["unexpected simulator state", state])
    ensure_booted(read_state, sim, status_timeout=300)


def install_test_app(sim, app, recover):
    """Retry only a timed-out infrastructure install, before any UI assertion.

    The caller is installing on the disposable CI simulator for the first
    time or has already uninstalled its test app. A timed-out install may
    have partially completed; reboot and reinstall the same
    exact-SHA bundle without touching any learner data. Never retry nonzero
    results or a learner test; the second timeout remains a stage failure.
    """
    try:
        sim("install", app, timeout=90)
    except subprocess.TimeoutExpired:
        print("NATIVE_SIMULATOR_INSTALL_TIMEOUT: reboot before one bounded retry", flush=True)
        recover()
        sim("install", app, timeout=180)


def prepare_host_install(boot, install):
    """Bounded installation before independent hosted/UI launch assertions.

    Do not manually launch/terminate here: hosted XCTest and every UI test
    launch the app directly and verify actual behavior. A preflight failure
    remains a mandatory stage failure, but must not suppress those stages.
    """
    boot()
    install()


class RecoveryHandoff:
    """Reuse a fresh recovery only for the immediately following sensitive gate.

    Recovery after failure remains mandatory; do not reboot the same untouched
    clean session twice before reinstalling. Every ordinary stage invalidates
    the handoff, and a failed recovery never creates one.
    """
    def __init__(self, recover, sensitive_stages, run_log=print):
        self.recover = recover
        self.sensitive_stages = frozenset(sensitive_stages)
        self.run_log = run_log
        self.pending = False
        self.ready = False

    def after_failure(self):
        self.pending = False
        self.ready = False
        self.recover()
        self.pending = True

    def before_stage(self, name):
        self.ready = self.pending and name in self.sensitive_stages
        self.pending = False

    def before_sensitive_ui(self):
        if self.ready:
            self.ready = False
            self.run_log("NATIVE_SIMULATOR_REUSE_FRESH_RECOVERY")
        else:
            self.recover()


def prepare_first_ui(reboot, reinstall):
    """Start sensitive UI checks from a new session, not earlier test AX state."""
    reboot()
    reinstall()


# Keep the WebKit/rotation and keyboard-note regressions independent of
# the local learning suite. New class tests default to the local suite.
SEEDED_CLASS = "NativeLessonUITests/NativeLessonUITests"
YOUTUBE_TEST = SEEDED_CLASS + "/testYouTubeLinkEntryAndReopenWithoutCaptions"
YOUTUBE_PASTE_TEST = SEEDED_CLASS + "/testYouTubeAuthoredCaptionPasteAndReviewAfterRelaunch"
NOTEBOOK_TEST = SEEDED_CLASS + "/testWordNotebookReviewAfterRelaunch"


def youtube_clipboard_fixture(filters):
    """Use only the two explicit, isolated learner-gesture QA stages."""
    if filters == ["-only-testing:" + YOUTUBE_PASTE_TEST]:
        return "1\n00:00:01,000 --> 00:00:03,000\nThe video is for Anna."
    if filters == ["-only-testing:" + YOUTUBE_TEST]:
        return "LinguaFlow QA video https://youtu.be/M7lc1UVf-VE"
    return None


def local_learning_filters(filters):
    return filters == ["-only-testing:" + SEEDED_CLASS, "-skip-testing:" + YOUTUBE_TEST,
                       "-skip-testing:" + YOUTUBE_PASTE_TEST, "-skip-testing:" + NOTEBOOK_TEST]


def local_translation_clipboard(filters, fixture_file):
    if not local_learning_filters(filters):
        return None
    # Same generated original speech timings as the seeded source-only lesson,
    # independent authored Vietnamese reference; never user/system data.
    return pathlib.Path(fixture_file).read_text(encoding="utf-8")


def verify_clipboard_fixture(expected, observed):
    """Confirm only authored disposable QA bytes, without logging payloads."""
    if observed.replace("\r\n", "\n").rstrip("\n") != expected.replace("\r\n", "\n").rstrip("\n"):
        raise subprocess.CalledProcessError(1, ["disposable simulator QA clipboard mismatch"])


def seed_and_verify_clipboard(udid, expected, budget, write=subprocess.run,
                              read=subprocess.check_output, pause=time.sleep,
                              recover=None):
    """Recover a disposable simulator only after repeated IPC timeouts.

    A completed write can be followed by a stale readback. Reobserve once
    without rewriting or launching any learner test, and require an exact
    authored fixture match. Never retry learner assertions or permanent errors.
    """
    for attempt in range(3 if recover is not None else 2):
        try:
            write(["xcrun", "simctl", "pbcopy", udid], input=expected,
                  text=True, check=True, timeout=budget.timeout(30))
            observed = read(["xcrun", "simctl", "pbpaste", udid],
                            text=True, timeout=budget.timeout(30))
        except (subprocess.CalledProcessError, subprocess.TimeoutExpired) as error:
            if isinstance(error, subprocess.CalledProcessError) and error.returncode != 60:
                raise
            if attempt == 0:
                print("NATIVE_CLIPBOARD_IPC_TIMEOUT: retry fixture setup once", flush=True)
                pause(budget.timeout(5))
            elif attempt == 1 and recover is not None:
                print("NATIVE_CLIPBOARD_IPC_TIMEOUT: recover disposable simulator before final fixture attempt", flush=True)
                recover()
            else:
                raise
        else:
            try:
                verify_clipboard_fixture(expected, observed)
            except subprocess.CalledProcessError:
                print("NATIVE_CLIPBOARD_READBACK_MISMATCH: reobserve fixture once", flush=True)
                observed = read(["xcrun", "simctl", "pbpaste", udid],
                                text=True, timeout=budget.timeout(10))
                verify_clipboard_fixture(expected, observed)
            return


def prepare_seeded_ui(filters, reboot, reinstall):
    """Isolate system-paste UI stages from prior XCTest accessibility state."""
    if filters == ["-only-testing:" + YOUTUBE_PASTE_TEST] or local_learning_filters(filters):
        prepare_first_ui(reboot, reinstall)
    else:
        reinstall()


def resolve_prebuilt_test_run(products):
    """Select the exact checkout's one prebuilt test configuration.

    A missing or ambiguous configuration is an infrastructure failure, never
    permission to silently build different test products or omit targets.
    """
    candidates = sorted(pathlib.Path(products).glob("*.xctestrun"))
    if len(candidates) != 1 or not candidates[0].is_file() or candidates[0].is_symlink():
        raise SystemExit("Expected exactly one regular prebuilt .xctestrun configuration")
    return str(candidates[0])


def prebuilt_test_command(base, filters):
    """Reuse the exact-SHA test products built once by the CI workflow."""
    return [*base, *filters, "test-without-building"]


def seeded_stage_specs():
    # The authored paste gate includes two launches and real system text entry.
    # Give it priority inside the unchanged overall simulator budget: iPad
    # reached ordinary reopen at 480s before the required final assertions.
    return [
        ("YouTube authored bilingual paste and durable review UI",
         ["-only-testing:" + YOUTUBE_PASTE_TEST], 600),
        ("YouTube link recovery and layout UI",
         ["-only-testing:" + YOUTUBE_TEST], 480),
        ("seeded keyboard and word notebook UI",
         ["-only-testing:" + NOTEBOOK_TEST], 480),
        ("seeded local learning UI",
         ["-only-testing:" + SEEDED_CLASS, "-skip-testing:" + YOUTUBE_TEST,
          "-skip-testing:" + YOUTUBE_PASTE_TEST, "-skip-testing:" + NOTEBOOK_TEST], 720),
    ]


def functional_stage_plan(preflight, host, files_import, starter, screenshots, consent, seeded):
    """Prioritize changed features without omitting any mandatory stage."""
    youtube_paste_stage, youtube_stage, notebook_stage, local_stage = [
        (name, lambda filters=filters, timeout=timeout: seeded(filters, timeout))
        for name, filters, timeout in seeded_stage_specs()
    ]
    return [
        ("simulator install preflight", preflight),
        ("host", host),
        local_stage,
        youtube_paste_stage,
        # The preceding iPhone run verified notebook review but exhausted
        # the unchanged job allowance before the actual Files picker. Give
        # that unverified learner flow first access to the remaining budget.
        ("actual Files document import UI", files_import),
        notebook_stage,
        youtube_stage,
        ("fresh offline starter UI", starter),
        ("starter screenshot export", screenshots),
        ("normal speech consent UI", consent),
    ]


# This is a device selection hint, never a substitute for measuring PNGs.
# New display models must be added only after checking their actual size.
LISTING_NAMES = {
    # Prefer older accepted Plus models after the repeated 17 Pro Max
    # CoreSimulator install/boot stall and listing test timeout. Availability
    # and exact PNG geometry remain mandatory; no resize or retry-to-green.
    "iPhone": ("iPhone 16 Plus", "iPhone 15 Plus", "iPhone 16 Pro Max",
               "iPhone 15 Pro Max", "iPhone 17 Pro Max", "iPhone 14 Pro Max", "iPhone 14 Plus"),
    "iPad": ("iPad Pro 13-inch (M5)", "iPad Pro 13-inch (M4)",
             "iPad Pro (12.9-inch) (6th generation)"),
}


# Functional checks repeatedly hit CoreSimulator install/AX initialization
# failures on the first-listed 17 Pro and 13-inch M5. On the same runtime,
# prefer an available representative alternate, not a larger phone or smaller
# tablet that changes the layout acceptance target. Listing is separate.
FUNCTIONAL_ALTERNATES = {
    "iPhone": ("iPhone 17", "iPhone 16", "iPhone 15"),
    "iPad": ("iPad Pro 13-inch (M4)", "iPad Pro (12.9-inch) (6th generation)",
             "iPad Air 13-inch (M4)", "iPad Air 13-inch (M3)"),
}


def available_family_devices(devices, family):
    return [(runtime, d) for runtime, items in reversed(list(devices.items()))
            if "iOS" in runtime for d in items
            if d.get("isAvailable") and d["name"].startswith(family)]


def select_device(devices, family, listing=False):
    if family not in LISTING_NAMES:
        raise ValueError("Expected iPhone or iPad")
    candidates = available_family_devices(devices, family)
    available = [d for _, d in candidates]
    if listing:
        for name in LISTING_NAMES[family]:
            match = next((d for d in available if d["name"] == name), None)
            if match is not None:
                return match
        raise ValueError("No known large-display " + family + " simulator; do not resize medium screenshots")
    if not available:
        raise ValueError("No available " + family + " simulator")
    # Keep the runtime the existing selector would have used. Do not switch
    # SDK/runtime merely to obtain another model, and no retry-to-green.
    preferred_runtime = candidates[0][0]
    for name in FUNCTIONAL_ALTERNATES[family]:
        match = next((d for runtime, d in candidates
                      if runtime == preferred_runtime and d["name"] == name), None)
        if match is not None:
            return match
    return available[0]


def promote_listing_screenshots(candidate, output, family, run):
    """Only a geometry-verified capture can acquire the listing output name."""
    destination = pathlib.Path(output)
    source = pathlib.Path(candidate)
    if destination.exists() or destination.is_symlink() or source.is_symlink() or not source.is_dir():
        raise ValueError("Refuse an unsafe or existing listing output path")
    run("python3", "native/ios/Tests/verify-listing-screenshots.py", str(source), family)
    source.rename(destination)


def export_starter_evidence(run, result, attachments, candidate_output, diagnostics, family, listing=False):
    """Retain only named original attachments on a host-side exporter failure."""
    try:
        run("xcrun", "xcresulttool", "export", "attachments", "--path",
            result, "--output-path", attachments)
        run("python3", "native/ios/Tests/export-starter-screenshots.py",
            attachments, candidate_output, family, timeout=240)
    except (subprocess.CalledProcessError, subprocess.TimeoutExpired):
        try:
            run("python3", "native/ios/Tests/export-starter-screenshots.py",
                "--quarantine", attachments, diagnostics,
                family, check=False, timeout=30)
        except (subprocess.CalledProcessError, subprocess.TimeoutExpired, OSError) as error:
            print("NATIVE_STARTER_QUARANTINE_UNAVAILABLE", type(error).__name__, flush=True)
        raise


def main(listing=False):
    family = os.environ["LF_FAMILY"]
    deadline = os.environ.get("LF_UI_DEADLINE")
    budget = SimulatorBudget(float(deadline) if deadline else None)
    checkpoint = stage_journal(os.environ.get("LF_STAGE_JOURNAL"))
    if listing and os.environ.get("LF_DISPOSABLE_SIMULATOR") != "1":
        raise SystemExit("Listing capture requires an explicitly disposable simulator environment")
    checkpoint("simulator discovery", "started")
    try:
        devices = json.loads(subprocess.check_output(
            ["xcrun", "simctl", "list", "devices", "available", "-j"],
            text=True, timeout=budget.timeout(90)))["devices"]
        device = select_device(devices, family, listing)
        # Inventory names/runtime only. The actual selected UDID is logged
        # separately; eligibility is observed, never assumed.
        print("NATIVE_SIMULATOR_FAMILY_INVENTORY",
              [(runtime, item["name"]) for runtime, item in available_family_devices(devices, family)],
              flush=True)
    except (subprocess.CalledProcessError, subprocess.TimeoutExpired, ValueError, KeyError):
        checkpoint("simulator discovery", "failed")
        raise
    checkpoint("simulator discovery", "passed")
    udid = device["udid"]
    app = "/tmp/linguaflow-ios/Build/Products/Debug-iphonesimulator/LinguaFlow.app"
    bundle = "org.linguaflow.candidate"
    appearance = "light" if family == "iPhone" else "dark"
    prefix = "/tmp/lf-listing" if listing else "/tmp/lf-starter"
    result = prefix + "-" + family + ".xcresult"
    attachments = prefix + "-attachments-" + family
    output = prefix + "-screenshots" + ("/" + family if listing else "")
    diagnostics = prefix + "-screenshot-diagnostics" + ("/" + family if listing else "")
    candidate_output = output + "-unverified" if listing else output
    if listing and any(pathlib.Path(p).exists() or pathlib.Path(p).is_symlink()
                       for p in (result, attachments, output, candidate_output, diagnostics)):
        raise SystemExit("Listing capture output already exists; preserve it and use a fresh disposable environment")

    def run(*args, check=True, timeout=None):
        return subprocess.run(args, check=check, timeout=budget.timeout(timeout))

    def test_command(args, timeout):
        return run_test_command(args, budget.timeout(timeout))

    def sim(*args, check=True, timeout=None):
        return run("xcrun", "simctl", args[0], udid, *args[1:], check=check, timeout=timeout)

    def read_state():
        return query_device_state(udid, budget=budget)

    def boot():
        ensure_booted(read_state, sim)

    def recover():
        recover_device(read_state, sim)

    handoff = RecoveryHandoff(recover, (
        "seeded local learning UI", "YouTube authored bilingual paste and durable review UI",
        "actual Files document import UI",
    ), lambda message: print(message, flush=True))

    def fresh():
        # xcodebuild can leave the selected device shut down after a passing
        # test; verify current state before trying to uninstall/install.
        ensure_booted(read_state, sim)
        sim("uninstall", bundle, timeout=90)
        install_test_app(sim, app, recover)

    # The workflow already used build-for-testing in this clean derived-data
    # directory. Run its exact test configuration directly, avoiding repeated
    # project/scheme resolution before each independently isolated stage.
    test_run = resolve_prebuilt_test_run("/tmp/linguaflow-ios/Build/Products")
    command = ["xcodebuild", "-xctestrun", test_run,
               "-destination", "platform=iOS Simulator,id=" + udid,
               "-parallel-testing-enabled", "NO"]

    def preflight():
        prepare_host_install(boot, lambda: install_test_app(sim, app, recover))

    def host():
        # Successful hosted suites finish within four minutes; a 15-minute
        # launch stall exhausted the shared budget before learner UI gates.
        # A timeout remains a failure, and independent UI gates still run.
        test_command(prebuilt_test_command(command, ["-only-testing:NativeLessonTests"]), 480)

    def starter():
        fresh()
        sim("ui", "appearance", appearance)
        test_command(prebuilt_test_command(command, ["-resultBundlePath", result,
            "-only-testing:NativeLessonUITests/OfflineStarterUITests"]), 600)

    # Export only after a passing starter test. Failure remains a gate.
    def screenshots():
        export_starter_evidence(run, result, attachments, candidate_output, diagnostics, family, listing)

    def starter_with_evidence():
        starter()
        screenshots()

    def seeded(filters, timeout):
        # The prior iPhone runner failed to initialize before a single UI
        # assertion with an AX-loaded notification timeout after hosted tests.
        # Start system-paste gates in clean sessions, not retries of assertions.
        prepare_seeded_ui(filters, handoff.before_sensitive_ui, fresh)
        seed_args = ["python3", "native/ios/Tests/seed-ui-lesson.py", udid]
        if local_learning_filters(filters):
            seed_args.append("--with-source-only")
        run(*seed_args)
        sim("ui", "appearance", appearance)
        print("NATIVE_UI_APPEARANCE", family, appearance, flush=True)
        clipboard = youtube_clipboard_fixture(filters)
        if clipboard is None:
            clipboard = local_translation_clipboard(filters, "native/ios/Tests/GeneratedFixture/vi.srt")
        if clipboard is not None:
            # Authored QA text only, on the disposable simulator. The app
            # must still receive it through an actual visible PasteButton tap.
            def recover_clipboard_fixture():
                # No UI test has launched. Reinstall only the disposable
                # exact-head candidate and reseed its authored QA data after
                # the same bounded boot recovery used for stalled installs.
                recover()
                fresh()
                run(*seed_args)
                sim("ui", "appearance", appearance)
            seed_and_verify_clipboard(udid, clipboard, budget,
                                      recover=recover_clipboard_fixture)
            print("NATIVE_CLIPBOARD_FIXTURE_VERIFIED", flush=True)
        try:
            test_command(prebuilt_test_command(command, filters), timeout)
        finally:
            # Only opt-in, numeric/boolean fixture diagnostics; no learner content.
            collect_fixture_diagnostics(sim)

    def files_import():
        if fixture_build_error is not None:
            raise fixture_build_error
        # Earlier Xcode tests can leave AX in a bad state. Reboot before
        # the Files gate, never retry a learner assertion.
        prepare_first_ui(handoff.before_sensitive_ui, fresh)
        # Stage original fixture files in a separate simulator-only app.
        # The learner selects them via the actual system Files picker, not
        # an import from LinguaFlow's own provider or a callback bypass.
        run("python3", "native/ios/Tests/prepare-files-fixture-host.py", "--install", udid, fixture_app)
        sim("ui", "appearance", appearance)
        try:
            files_result = "/tmp/lf-files-" + family + ".xcresult"
            test_command(prebuilt_test_command(command, ["-resultBundlePath", files_result,
                "-only-testing:NativeLessonUITests/FilesImportUITests"]), 900)
        except (subprocess.CalledProcessError, subprocess.TimeoutExpired):
            # Export only explicitly named screenshots of the disposable fixture
            # picker, never the full xcresult or automatic attachments.
            try:
                with tempfile.TemporaryDirectory() as tmp:
                    run("xcrun", "xcresulttool", "export", "attachments", "--path",
                        files_result, "--output-path", tmp, timeout=30)
                    retain_files_picker_screenshots(tmp, "/tmp/lf-files-picker-diagnostics")
            except (subprocess.CalledProcessError, subprocess.TimeoutExpired, OSError, ValueError) as error:
                print("NATIVE_FILES_SCREENSHOT_EXPORT_UNAVAILABLE", type(error).__name__, flush=True)
            raise
        finally:
            # Only opt-in, numeric/boolean fixture diagnostics; no learner content.
            collect_fixture_diagnostics(sim)

    def consent():
        fresh()
        # Normal system permission UI only; never edit TCC or grant permission.
        try:
            test_command(prebuilt_test_command(command, ["-only-testing:NativeLessonUITests/SpeechConsentUITests"]), 600)
        finally:
            collect_fixture_diagnostics(sim)

    if listing:
        # This is a supplemental screenshot session only, not the functional
        # matrix. Run it after exact-SHA functional acceptance, never in lieu.
        print("NATIVE_LISTING_CAPTURE_ONLY", device["name"], udid, flush=True)
        try:
            preflight()
            starter_with_evidence()
            promote_listing_screenshots(candidate_output, output, family, run)
        finally:
            sim("shutdown", check=False, timeout=90)
        return

    # Compile before simulator boot. A build failure stays red for
    # Files while independent learner checks still run.
    fixture_workspace = tempfile.TemporaryDirectory()
    fixture_app = str(pathlib.Path(fixture_workspace.name) / "FixtureHost.app")
    fixture_build_error = None
    checkpoint("Files fixture host build", "started")
    try:
        run("python3", "native/ios/Tests/prepare-files-fixture-host.py", "--build", fixture_app, timeout=360)
        checkpoint("Files fixture host build", "passed")
    except (subprocess.CalledProcessError, subprocess.TimeoutExpired) as error:
        checkpoint("Files fixture host build", "failed")
        fixture_build_error = error
        print("NATIVE_FILES_FIXTURE_HOST_BUILD_FAILED", error, flush=True)

    print("SIMULATOR SMOKE", device["name"], udid, flush=True)
    try:
        # Hosted XCTest and learner UI stages perform actual app launches.
        # A separate simctl launch/terminate was redundant and could time out
        # before run_stages had a chance to preserve independent evidence.
        # Exact-SHA runs repeatedly exhausted their job budget before the
        # new local-paste and YouTube/keyboard regressions. Move those gates ahead of
        # long Files and export/ASR stages; every gate is still mandatory.
        failures = run_stages(functional_stage_plan(preflight, host, files_import, starter,
            screenshots, consent, seeded), handoff.after_failure, lambda message: print(message, flush=True), checkpoint,
            before_stage=handoff.before_stage,
            host_only=("starter screenshot export",),
            requires_success={"starter screenshot export": "fresh offline starter UI"}, budget=budget)
        if failures:
            raise SystemExit("Native simulator failures: " + ", ".join(failures))
    finally:
        fixture_workspace.cleanup()
        try:
            sim("shutdown", check=False, timeout=90)
        except subprocess.TimeoutExpired:
            print("NATIVE_SIMULATOR_SHUTDOWN_TIMEOUT", flush=True)


class StageTests(unittest.TestCase):
    def test_source_only_clipboard_isolated_to_local_learning_stage(self):
        with tempfile.TemporaryDirectory() as tmp:
            fixture = pathlib.Path(tmp) / "vi.srt"
            fixture.write_text("1\n00:00:00,000 --> 00:00:01,000\nBản dịch.", encoding="utf-8")
            local = seeded_stage_specs()[-1][1]
            self.assertTrue(local_learning_filters(local))
            self.assertEqual(local_translation_clipboard(local, fixture), fixture.read_text(encoding="utf-8"))
            for _, filters, _ in seeded_stage_specs()[:-1]:
                self.assertFalse(local_learning_filters(filters))
                self.assertIsNone(local_translation_clipboard(filters, pathlib.Path(tmp) / "missing.srt"))


    def test_starter_export_timeout_quarantines_and_stays_red(self):
        calls = []
        original = subprocess.TimeoutExpired(["export"], 240)
        def fake(*args, **kwargs):
            calls.append((args, kwargs))
            if "candidate" in args:
                raise original
            if "--quarantine" in args:
                raise subprocess.TimeoutExpired(["quarantine"], 30)
        with self.assertRaises(subprocess.TimeoutExpired) as failure:
            export_starter_evidence(fake, "result", "attachments", "candidate", "diagnostics", "iPhone", True)
        self.assertIs(failure.exception, original)
        self.assertEqual(calls[1][1]["timeout"], 240)
        self.assertIn("--quarantine", calls[2][0])
        self.assertEqual(calls[2][1]["timeout"], 30)


    def test_functional_export_uses_same_bounded_host_budget(self):
        calls = []
        export_starter_evidence(lambda *args, **kwargs: calls.append((args, kwargs)),
                                "result", "attachments", "candidate", "diagnostics", "iPhone")
        self.assertEqual(calls[1][1]["timeout"], 240)
        self.assertEqual(len(calls), 2)

    def test_host_screenshot_failure_stays_red_without_reboot(self):
        events = []
        def capture():
            raise subprocess.TimeoutExpired(["export"], 120)
        failures = run_stages([("starter", lambda: events.append("learned")),
                               ("export", capture),
                               ("consent", lambda: events.append("consent"))],
                              lambda: self.fail("host-only export must not reboot simulator"),
                              lambda _: None,
                              lambda name, status: events.append((name, status)),
                              host_only=("export",), requires_success={"export": "starter"})
        self.assertEqual(failures, ["export"])
        self.assertIn(("starter", "passed"), events)
        self.assertIn(("export", "failed"), events)
        self.assertIn(("consent", "passed"), events)

    def test_no_export_after_failed_starter_and_independent_stage_runs(self):
        events = []
        def fail():
            raise subprocess.CalledProcessError(65, ["starter"])
        failures = run_stages([("starter", fail),
                               ("export", lambda: self.fail("failed starter cannot export")),
                               ("consent", lambda: events.append("consent"))],
                              lambda: events.append("recovered"), lambda _: None,
                              lambda name, status: events.append((name, status)),
                              host_only=("export",), requires_success={"export": "starter"})
        self.assertEqual(failures, ["starter", "export (not run)"])
        self.assertIn("recovered", events)
        self.assertIn(("export", "not_run"), events)
        self.assertIn(("consent", "passed"), events)

    def test_files_picker_evidence_allowlist(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = pathlib.Path(tmp)
            out = root / "out"
            data = b"\x89PNG\r\n\x1a\nfixture"
            (root / "screen.png").write_bytes(data)
            manifest = [{"testIdentifier": "FilesImportUITests/testActualFilesImportRejectsOversizeAndRestoresBilingualLesson",
                         "attachments": [{"suggestedHumanReadableName": "Files-picker-still-present-LF-import-audio_1.png",
                                          "exportedFileName": "screen.png"},
                                         {"suggestedHumanReadableName": "automatic screenshot",
                                          "exportedFileName": "secret.png"}]}]
            (root / "manifest.json").write_text(json.dumps(manifest))
            retain_files_picker_screenshots(root, out)
            self.assertEqual([p.name for p in out.iterdir()], ["Files-picker-still-present-LF-import-audio.png"])
            self.assertEqual(next(out.iterdir()).read_bytes(), data)
            manifest[0]["attachments"][0]["exportedFileName"] = "../screen.png"
            (root / "manifest.json").write_text(json.dumps(manifest))
            with self.assertRaises(ValueError):
                retain_files_picker_screenshots(root, out)

    def test_clipboard_ipc_timeout_retries_only_fixture_setup(self):
        calls = []
        def write(args, **kwargs):
            calls.append(args)
            if len(calls) == 1:
                raise subprocess.CalledProcessError(60, args)
        seed_and_verify_clipboard("disposable", "one\ntwo", SimulatorBudget(),
                                  write=write, read=lambda *args, **kw: "one\ntwo",
                                  pause=lambda delay: None)
        self.assertEqual(len(calls), 2)
        calls.clear()
        def permanent(args, **kwargs):
            calls.append(args)
            raise subprocess.CalledProcessError(1, args)
        with self.assertRaises(subprocess.CalledProcessError):
            seed_and_verify_clipboard("disposable", "one", SimulatorBudget(),
                                      write=permanent, pause=lambda delay: None)
        self.assertEqual(len(calls), 1)
        calls.clear()
        with self.assertRaises(subprocess.CalledProcessError):
            seed_and_verify_clipboard("disposable", "one", SimulatorBudget(),
                                      write=lambda *args, **kw: calls.append(args),
                                      read=lambda *args, **kw: "wrong",
                                      pause=lambda delay: None)
        self.assertEqual(len(calls), 1)


    def test_repeated_clipboard_timeout_recovers_once_before_final_fixture_attempt(self):
        calls = []
        def write(args, **kwargs):
            calls.append("write")
            if calls.count("write") <= 2:
                raise subprocess.CalledProcessError(60, args)
        seed_and_verify_clipboard("disposable", "one", SimulatorBudget(),
                                  write=write, read=lambda *a, **k: "one",
                                  pause=lambda delay: calls.append("pause"),
                                  recover=lambda: calls.append("recover"))
        self.assertEqual(calls, ["write", "pause", "write", "recover", "write"])

    def test_clipboard_recovery_does_not_mask_final_failure_or_wrong_payload(self):
        calls = []
        def write(args, **kwargs):
            calls.append("write")
            raise subprocess.CalledProcessError(60, args)
        with self.assertRaises(subprocess.CalledProcessError):
            seed_and_verify_clipboard("disposable", "one", SimulatorBudget(),
                                      write=write, pause=lambda delay: None,
                                      recover=lambda: calls.append("recover"))
        self.assertEqual(calls, ["write", "write", "recover", "write"])
        calls.clear()
        with self.assertRaises(subprocess.CalledProcessError):
            seed_and_verify_clipboard("disposable", "one", SimulatorBudget(),
                                      write=lambda *a, **k: calls.append("write"),
                                      read=lambda *a, **k: "wrong",
                                      recover=lambda: calls.append("recover"))
        self.assertEqual(calls, ["write"])

    def test_clipboard_stale_readback_uses_one_read_without_rewriting(self):
        events = []
        observations = iter(["stale authored data", "one\ntwo"])
        def write(*args, **kw):
            events.append(("write", kw["input"]))
        def read(*args, **kw):
            events.append(("read", kw["timeout"]))
            return next(observations)
        seed_and_verify_clipboard("disposable", "one\ntwo", SimulatorBudget(),
                                  write=write, read=read,
                                  recover=lambda: self.fail("unexpected reboot"))
        self.assertEqual(events, [("write", "one\ntwo"), ("read", 30), ("read", 10)])

    def test_clipboard_persistent_readback_mismatch_stays_red(self):
        events = []
        def read(*args, **kw):
            events.append("read")
            return "wrong"
        with self.assertRaises(subprocess.CalledProcessError):
            seed_and_verify_clipboard("disposable", "one", SimulatorBudget(),
                    write=lambda *a, **k: events.append("write"), read=read,
                    recover=lambda: self.fail("unexpected reboot"))
        self.assertEqual(events, ["write", "read", "read"])

    def test_clipboard_readback_timeout_does_not_rewrite(self):
        events = []
        def read(*args, **kw):
            events.append("read")
            if events.count("read") == 1:
                return ""
            raise subprocess.TimeoutExpired(["pbpaste"], 10)
        with self.assertRaises(subprocess.TimeoutExpired):
            seed_and_verify_clipboard("disposable", "one", SimulatorBudget(),
                    write=lambda *a, **k: events.append("write"), read=read,
                    recover=lambda: self.fail("unexpected reboot"))
        self.assertEqual(events, ["write", "read", "read"])

    def test_clipboard_fixture_verification_keeps_multiline_payload(self):
        verify_clipboard_fixture("one\ntwo", "one\r\ntwo\n")
        with self.assertRaises(subprocess.CalledProcessError):
            verify_clipboard_fixture("one\ntwo", "one")
        with self.assertRaises(subprocess.CalledProcessError):
            verify_clipboard_fixture("one\ntwo", "one two")
        with self.assertRaises(subprocess.CalledProcessError):
            verify_clipboard_fixture("one\ntwo", "one\ntwo ")


    def test_clipboard_fixtures_are_isolated_to_actual_paste_gates(self):
        self.assertEqual(youtube_clipboard_fixture(["-only-testing:" + YOUTUBE_TEST]),
                         "LinguaFlow QA video https://youtu.be/M7lc1UVf-VE")
        self.assertEqual(youtube_clipboard_fixture(["-only-testing:" + YOUTUBE_PASTE_TEST]),
                         "1\n00:00:01,000 --> 00:00:03,000\nThe video is for Anna.")
        self.assertIsNone(youtube_clipboard_fixture(["-only-testing:" + NOTEBOOK_TEST]))
        self.assertIsNone(youtube_clipboard_fixture(["-only-testing:" + SEEDED_CLASS,
                                                     "-skip-testing:" + YOUTUBE_TEST]))


    def test_budget_caps_default_and_explicit_timeouts(self):
        values = iter((100, 125, 200))
        budget = SimulatorBudget(200, now=lambda: next(values))
        self.assertEqual(budget.timeout(), 100)
        self.assertEqual(budget.timeout(30), 30)
        with self.assertRaises(subprocess.TimeoutExpired):
            budget.timeout(900)
        self.assertEqual(SimulatorBudget().timeout(), 120)
        self.assertEqual(SimulatorBudget().timeout(600), 600)

    def test_diagnostic_timeout_never_hides_original_ui_failure(self):
        def sim(*args, **kwargs):
            self.assertEqual(kwargs["timeout"], 30)
            raise subprocess.TimeoutExpired(args, 30)
        def stage():
            try:
                raise subprocess.CalledProcessError(65, ["xcodebuild"])
            finally:
                collect_fixture_diagnostics(sim)
        with self.assertRaises(subprocess.CalledProcessError) as error:
            stage()
        self.assertEqual(error.exception.returncode, 65)

    def test_stage_journal_preserves_failed_and_unrun_result(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = pathlib.Path(tmp) / "stages.jsonl"
            checkpoint = stage_journal(path)
            def fail():
                raise subprocess.TimeoutExpired(["test"], 1)
            failures = run_stages([("Files", fail), ("starter", lambda: self.fail("must not run"))],
                                  fail, lambda _: None, checkpoint)
            self.assertEqual(failures, ["Files", "simulator recovery", "starter (not run)"])
            data = [json.loads(line) for line in path.read_text().splitlines()]
            self.assertEqual([(x["stage"], x["status"]) for x in data], [
                ("Files", "started"), ("Files", "failed"),
                ("simulator recovery", "started"), ("simulator recovery", "failed"),
                ("starter", "not_run"),
            ])
            with self.assertRaises(FileExistsError):
                stage_journal(path)

    def test_listing_device_selection_never_falls_back_to_medium(self):
        medium = {"name": "iPhone 17 Pro", "udid": "medium", "isAvailable": True}
        large = {"name": "iPhone 17 Pro Max", "udid": "large", "isAvailable": True}
        devices = {"com.apple.CoreSimulator.SimRuntime.iOS-26-5": [medium, large]}
        self.assertEqual(select_device(devices, "iPhone")["udid"], "medium")
        self.assertEqual(select_device(devices, "iPhone", listing=True)["udid"], "large")
        large["isAvailable"] = False
        with self.assertRaisesRegex(ValueError, "do not resize"):
            select_device(devices, "iPhone", listing=True)

    def test_listing_prefers_accepted_plus_without_changing_functional_device(self):
        devices = {"com.apple.CoreSimulator.SimRuntime.iOS-26-5": [
            {"name": "iPhone 17 Pro", "udid": "functional", "isAvailable": True},
            {"name": "iPhone 17 Pro Max", "udid": "max", "isAvailable": True},
            {"name": "iPhone 15 Plus", "udid": "plus15", "isAvailable": True},
            {"name": "iPhone 16 Plus", "udid": "plus16", "isAvailable": True},
        ]}
        self.assertEqual(select_device(devices, "iPhone")["udid"], "functional")
        self.assertEqual(select_device(devices, "iPhone", listing=True)["udid"], "plus16")
        devices[next(iter(devices))][-1]["isAvailable"] = False
        self.assertEqual(select_device(devices, "iPhone", listing=True)["udid"], "plus15")
        devices[next(iter(devices))][-2]["isAvailable"] = False
        self.assertEqual(select_device(devices, "iPhone", listing=True)["udid"], "max")

    def test_functional_alternate_preserves_runtime_and_listing_targets(self):
        current = "com.apple.CoreSimulator.SimRuntime.iOS-26-5"
        previous = "com.apple.CoreSimulator.SimRuntime.iOS-26-0"
        pro = {"name": "iPhone 17 Pro", "udid": "pro", "isAvailable": True}
        regular = {"name": "iPhone 17", "udid": "regular", "isAvailable": True}
        old = {"name": "iPhone 16", "udid": "old", "isAvailable": True}
        large = {"name": "iPhone 17 Pro Max", "udid": "large", "isAvailable": True}
        devices = {previous: [old], current: [pro, large, regular]}
        self.assertEqual(select_device(devices, "iPhone")["udid"], "regular")
        self.assertEqual(select_device(devices, "iPhone", listing=True)["udid"], "large")
        regular["isAvailable"] = False
        self.assertEqual(select_device(devices, "iPhone")["udid"], "pro")

    def test_functional_tablet_alternate_keeps_large_display(self):
        current = "com.apple.CoreSimulator.SimRuntime.iOS-26-5"
        original = {"name": "iPad Pro 13-inch (M5)", "udid": "m5", "isAvailable": True}
        alternate = {"name": "iPad Pro 13-inch (M4)", "udid": "m4", "isAvailable": True}
        small = {"name": "iPad Pro 11-inch (M5)", "udid": "small", "isAvailable": True}
        devices = {current: [original, small, alternate]}
        self.assertEqual(select_device(devices, "iPad")["udid"], "m4")
        self.assertEqual(select_device(devices, "iPad", listing=True)["udid"], "m5")
        alternate["isAvailable"] = False
        self.assertEqual(select_device(devices, "iPad")["udid"], "m5")
        self.assertEqual([item["udid"] for _, item in available_family_devices(devices, "iPad")],
                         ["m5", "small"])

    def test_functional_tablet_air_alternate_from_actual_inventory(self):
        current = "com.apple.CoreSimulator.SimRuntime.iOS-26-5"
        original = {"name": "iPad Pro 13-inch (M5)", "udid": "pro", "isAvailable": True}
        air = {"name": "iPad Air 13-inch (M4)", "udid": "air", "isAvailable": True}
        small = {"name": "iPad Air 11-inch (M4)", "udid": "small", "isAvailable": True}
        devices = {current: [original, small, air]}
        self.assertEqual(select_device(devices, "iPad")["udid"], "air")
        self.assertEqual(select_device(devices, "iPad", listing=True)["udid"], "pro")
        air["isAvailable"] = False
        self.assertEqual(select_device(devices, "iPad")["udid"], "pro")

    def test_listing_selection_rejects_wrong_runtime_and_unknown_family(self):
        large = {"name": "iPad Pro 13-inch (M5)", "udid": "tablet", "isAvailable": True}
        devices = {"com.apple.CoreSimulator.SimRuntime.tvOS-26-0": [large]}
        with self.assertRaises(ValueError):
            select_device(devices, "iPad", listing=True)
        devices = {"com.apple.CoreSimulator.SimRuntime.iOS-26-5": [large]}
        self.assertEqual(select_device(devices, "iPad", listing=True)["udid"], "tablet")
        with self.assertRaises(ValueError):
            select_device(devices, "Android", listing=True)

    def test_listing_rejected_capture_is_not_promoted(self):
        with tempfile.TemporaryDirectory() as folder:
            candidate = pathlib.Path(folder) / "unverified"
            candidate.mkdir()
            (candidate / "original.png").write_bytes(b"original")
            output = pathlib.Path(folder) / "verified-geometry"
            def reject(*args):
                raise subprocess.CalledProcessError(1, args)
            with self.assertRaises(subprocess.CalledProcessError):
                promote_listing_screenshots(candidate, output, "iPhone", reject)
            self.assertFalse(output.exists())
            self.assertEqual((candidate / "original.png").read_bytes(), b"original")
            calls = []
            promote_listing_screenshots(candidate, output, "iPhone", lambda *args: calls.append(args))
            self.assertFalse(candidate.exists())
            self.assertEqual((output / "original.png").read_bytes(), b"original")
            self.assertEqual(calls[0][-2:], (str(candidate), "iPhone"))
            with self.assertRaises(ValueError):
                promote_listing_screenshots(candidate, output, "iPhone", lambda *args: self.fail("must not overwrite"))

    def test_host_preflight_only_boots_and_installs(self):
        events = []
        prepare_host_install(lambda: events.append("boot"),
                             lambda: events.append("install"))
        self.assertEqual(events, ["boot", "install"])

    def test_preflight_failure_still_attempts_host_and_user_ui(self):
        events = []
        def install():
            events.append("install")
            raise subprocess.TimeoutExpired(["simctl", "install"], 180)
        failures = run_stages([
            ("simulator install preflight", lambda: prepare_host_install(
                lambda: events.append("boot"), install)),
            ("host", lambda: events.append("actual hosted launch")),
            ("Files", lambda: events.append("actual UI launch")),
        ], lambda: events.append("recover"), lambda _: None)
        self.assertEqual(events, ["boot", "install", "recover", "actual hosted launch", "actual UI launch"])
        self.assertEqual(failures, ["simulator install preflight"])

    def test_failed_boot_does_not_attempt_install(self):
        def boot():
            raise subprocess.TimeoutExpired(["simctl", "bootstatus"], 600)
        with self.assertRaises(subprocess.TimeoutExpired):
            prepare_host_install(boot, lambda: self.fail("should not install"))

    def test_install_timeout_reboots_and_reinstalls_exact_bundle_once(self):
        calls = []
        def sim(*args, **kwargs):
            calls.append((args, kwargs))
            if len(calls) == 1:
                raise subprocess.TimeoutExpired(args, kwargs["timeout"])
        install_test_app(sim, "/tmp/fixture.app", lambda: calls.append("recover"))
        self.assertEqual(calls, [
            (("install", "/tmp/fixture.app"), {"timeout": 90}),
            "recover",
            (("install", "/tmp/fixture.app"), {"timeout": 180}),
        ])

    def test_install_timeout_exhaustion_remains_failure(self):
        calls = []
        def sim(*args, **kwargs):
            calls.append(kwargs["timeout"])
            raise subprocess.TimeoutExpired(args, kwargs["timeout"])
        with self.assertRaises(subprocess.TimeoutExpired):
            install_test_app(sim, "app", lambda: calls.append("recover"))
        self.assertEqual(calls, [90, "recover", 180])

    def test_install_nonzero_or_recovery_failure_never_retries(self):
        for first_error in (subprocess.CalledProcessError(1, ["install"]),
                            subprocess.TimeoutExpired(["install"], 90)):
            calls = []
            def sim(*args, **kwargs):
                calls.append("install")
                raise first_error
            def recover():
                calls.append("recover")
                raise subprocess.CalledProcessError(1, ["boot"])
            with self.assertRaises(subprocess.CalledProcessError):
                install_test_app(sim, "app", recover)
            self.assertEqual(calls, ["install", "recover"] if isinstance(
                first_error, subprocess.TimeoutExpired) else ["install"])

    def test_successful_install_never_recovers(self):
        calls = []
        install_test_app(lambda *args, **kw: calls.append((args, kw)), "app",
                         lambda: self.fail("must not recover after successful install"))
        self.assertEqual(calls, [(("install", "app"), {"timeout": 90})])

    def test_first_ui_reboots_before_reinstall_and_propagates_failure(self):
        events = []
        prepare_first_ui(lambda: events.append("reboot"), lambda: events.append("reinstall"))
        self.assertEqual(events, ["reboot", "reinstall"])
        def failed_boot():
            raise subprocess.TimeoutExpired(["simctl", "bootstatus"], 300)
        with self.assertRaises(subprocess.TimeoutExpired):
            prepare_first_ui(failed_boot, lambda: self.fail("must not install after failed boot"))

    def test_seeded_paste_isolates_first_ui_from_host_ax_state(self):
        events = []
        for name, filters, _ in seeded_stage_specs():
            events.append(name)
            prepare_seeded_ui(filters, lambda: events.append("reboot"),
                              lambda: events.append("reinstall"))
        paste, layout, notebook, local = [spec[0] for spec in seeded_stage_specs()]
        self.assertEqual(events, [paste, "reboot", "reinstall", layout, "reinstall",
                                  notebook, "reinstall", local, "reboot", "reinstall"])

    def test_seeded_paste_reset_failure_does_not_launch_or_retry_assertion(self):
        events = []
        def reboot():
            events.append("reboot")
            raise subprocess.TimeoutExpired(["simctl", "bootstatus"], 300)
        def paste():
            prepare_seeded_ui(["-only-testing:" + YOUTUBE_PASTE_TEST], reboot,
                              lambda: self.fail("must not install"))
            self.fail("must not launch paste assertions after failed boot")
        failures = run_stages([("paste", paste), ("notebook", lambda: events.append("notebook"))],
                              lambda: events.append("recover"), lambda _: None)
        self.assertEqual(failures, ["paste"])
        self.assertEqual(events, ["reboot", "recover", "notebook"])

    def test_recovery_handoff_preserves_failure_and_reinstalls_next_sensitive_ui(self):
        events = []
        handoff = RecoveryHandoff(lambda: events.append("reboot"), ("paste",),
                                  lambda _: None)
        def fail():
            events.append("local failure")
            raise subprocess.CalledProcessError(65, ["xcodebuild"])
        def paste():
            prepare_first_ui(handoff.before_sensitive_ui, lambda: events.append("reinstall"))
            events.append("actual paste assertion")
        failures = run_stages([("local", fail), ("paste", paste)], handoff.after_failure,
                              lambda _: None, before_stage=handoff.before_stage)
        self.assertEqual(failures, ["local"])
        self.assertEqual(events, ["local failure", "reboot", "reinstall", "actual paste assertion"])

    def test_recovery_handoff_is_single_use_and_not_shared_across_ordinary_stage(self):
        events = []
        handoff = RecoveryHandoff(lambda: events.append("reboot"), ("paste",),
                                  lambda _: None)
        handoff.after_failure()
        handoff.before_stage("paste")
        handoff.before_sensitive_ui()
        handoff.before_sensitive_ui()
        self.assertEqual(events, ["reboot", "reboot"])
        handoff.after_failure()
        handoff.before_stage("notebook")
        handoff.before_stage("paste")
        handoff.before_sensitive_ui()
        self.assertEqual(events, ["reboot", "reboot", "reboot", "reboot"])
        handoff.after_failure()
        handoff.before_stage("paste")
        # A skipped sensitive stage must not lend its token to another stage.
        handoff.before_stage("paste")
        handoff.before_sensitive_ui()
        self.assertEqual(events, ["reboot"] * 6)

    def test_recovery_handoff_does_not_mark_failed_reboot_ready(self):
        events = []
        def reboot():
            events.append("reboot")
            if len(events) == 1:
                raise subprocess.TimeoutExpired(["simctl", "bootstatus"], 300)
        handoff = RecoveryHandoff(reboot, ("paste",), lambda _: None)
        with self.assertRaises(subprocess.TimeoutExpired):
            handoff.after_failure()
        handoff.before_stage("paste")
        handoff.before_sensitive_ui()
        self.assertEqual(events, ["reboot", "reboot"])

    def test_prebuilt_configuration_requires_one_regular_file(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = pathlib.Path(tmp)
            with self.assertRaises(SystemExit):
                resolve_prebuilt_test_run(root)
            first = root / "LinguaFlow.xctestrun"
            first.write_text("authored test configuration")
            self.assertEqual(resolve_prebuilt_test_run(root), str(first))
            second = root / "unexpected.xctestrun"
            second.write_text("another configuration")
            with self.assertRaises(SystemExit):
                resolve_prebuilt_test_run(root)
            second.unlink()
            first.unlink()
            first.symlink_to(root / "missing")
            with self.assertRaises(SystemExit):
                resolve_prebuilt_test_run(root)

    def test_prebuilt_test_command_preserves_target_filters_and_result_bundle(self):
        base = ["xcodebuild", "-xctestrun", "/tmp/Products/LinguaFlow.xctestrun", "-destination", "platform=iOS Simulator,id=one"]
        filters = ["-resultBundlePath", "/tmp/starter.xcresult", "-only-testing:NativeLessonUITests/OfflineStarterUITests"]
        self.assertEqual(prebuilt_test_command(base, filters), [*base, *filters, "test-without-building"])
        self.assertEqual(base[-1], "platform=iOS Simulator,id=one")
        for _, seeded_filters, _ in seeded_stage_specs():
            self.assertEqual(prebuilt_test_command(base, seeded_filters), [*base, *seeded_filters, "test-without-building"])

    def test_failure_does_not_skip_other_checks_or_pass(self):
        events = []

        def fail():
            events.append("failed stage")
            raise subprocess.CalledProcessError(65, ["xcodebuild"])

        failures = run_stages([
            ("starter", fail),
            ("seeded", lambda: events.append("seeded")),
            ("consent", fail),
        ], lambda: events.append("recover"), lambda _: None)
        self.assertEqual(events, ["failed stage", "recover", "seeded", "failed stage"])
        self.assertEqual(failures, ["starter", "consent"])

    def test_recovery_failure_marks_remaining_checks_not_run(self):
        def fail():
            raise subprocess.CalledProcessError(65, ["xcodebuild"])

        failures = run_stages([
            ("host", fail), ("starter", lambda: self.fail("must not run")),
            ("consent", lambda: self.fail("must not run")),
        ], fail, lambda _: None)
        self.assertEqual(failures, ["host", "simulator recovery",
                                    "starter (not run)", "consent (not run)"])

    def test_boot_timeout_records_unrun_checks(self):
        def fail():
            raise subprocess.CalledProcessError(65, ["xcodebuild"])

        def stalled_boot():
            raise subprocess.TimeoutExpired(["simctl", "bootstatus"], 300)

        self.assertEqual(run_stages([
            ("seeded", fail), ("consent", lambda: self.fail("must not run")),
        ], stalled_boot, lambda _: None), ["seeded", "simulator recovery", "consent (not run)"])

    def test_stage_process_timeout_is_failure_and_later_stage_runs(self):
        events = []
        failures = run_stages([
            ("hung AX", lambda: run_test_command([sys.executable, "-c", "import time; time.sleep(10)"], 0.1)),
            ("next", lambda: events.append("next")),
        ], lambda: events.append("recover"), lambda _: None)
        self.assertEqual(failures, ["hung AX"])
        self.assertEqual(events, ["recover", "next"])

    def test_stage_process_nonzero_is_failure(self):
        with self.assertRaises(subprocess.CalledProcessError):
            run_test_command([sys.executable, "-c", "raise SystemExit(7)"], 2)

    def test_state_selection_rejects_unavailable_and_other_devices(self):
        listing = {"devices": {"runtime": [
            {"udid": "other", "isAvailable": True, "state": "Booted"},
            {"udid": "selected", "isAvailable": True, "state": "Shutdown"},
            {"udid": "missing", "isAvailable": False, "state": "Shutdown"},
        ]}}
        self.assertEqual(device_state(listing, "selected"), "Shutdown")
        with self.assertRaises(subprocess.CalledProcessError):
            device_state(listing, "missing")

    def test_state_query_recovers_from_observed_timeout(self):
        calls, waits = [], []
        def output(command, **kwargs):
            calls.append((command, kwargs))
            if len(calls) == 1:
                raise subprocess.TimeoutExpired(command, kwargs["timeout"])
            return json.dumps({"devices": {"runtime": [
                {"udid": "selected", "isAvailable": True, "state": "Booted"}]}})
        self.assertEqual(query_device_state("selected", output, waits.append), "Booted")
        self.assertEqual([kwargs["timeout"] for _, kwargs in calls], [45, 90])
        self.assertEqual(waits, [5])

    def test_state_query_stops_at_job_deadline(self):
        clock = [0]
        calls, waits = [], []
        def output(command, **kwargs):
            calls.append(kwargs["timeout"])
            clock[0] += kwargs["timeout"]
            raise subprocess.TimeoutExpired(command, kwargs["timeout"])
        with self.assertRaises(subprocess.TimeoutExpired):
            query_device_state("selected", output, waits.append,
                               budget=SimulatorBudget(deadline=3, now=lambda: clock[0]))
        self.assertEqual(calls, [3])
        self.assertEqual(waits, [])

    def test_state_query_exhaustion_is_failure(self):
        calls, waits = [], []
        def output(command, **kwargs):
            calls.append(kwargs["timeout"])
            raise subprocess.TimeoutExpired(command, kwargs["timeout"])
        with self.assertRaises(subprocess.TimeoutExpired):
            query_device_state("selected", output, waits.append)
        self.assertEqual(calls, [45, 90, 90])
        self.assertEqual(waits, [5, 5])

    def test_state_query_does_not_retry_missing_device_or_nonzero(self):
        def missing(*args, **kwargs):
            return '{"devices":{"runtime":[]}}'
        def nonzero(*args, **kwargs):
            raise subprocess.CalledProcessError(1, args)
        for output in (missing, nonzero):
            with self.assertRaises(subprocess.CalledProcessError):
                query_device_state("selected", output, lambda _: self.fail("unexpected retry"))

    def test_fresh_stage_boots_already_shutdown_simulator(self):
        states = iter(["Shutdown", "Booted"])
        calls = []
        ensure_booted(lambda: next(states), lambda *args, **kw: calls.append((args, kw)))
        self.assertEqual(calls, [(("boot",), {"timeout": 90}),
                                 (("bootstatus", "-b"), {"timeout": 600})])

    def test_recovery_from_shutdown_does_not_shutdown_again(self):
        states = iter(["Shutdown", "Shutdown", "Booted"])
        calls = []
        recover_device(lambda: next(states), lambda *args, **kw: calls.append((args, kw)))
        self.assertEqual(calls, [(("boot",), {"timeout": 90}),
                                 (("bootstatus", "-b"), {"timeout": 300})])

    def test_recovery_rechecks_state_after_racing_shutdown(self):
        states = iter(["Booted", "Shutdown", "Shutdown", "Booted"])
        calls = []
        def command(*args, **kwargs):
            calls.append(args)
            if args == ("shutdown",):
                raise subprocess.CalledProcessError(149, args)
        recover_device(lambda: next(states), command)
        self.assertEqual(calls, [("shutdown",), ("boot",), ("bootstatus", "-b")])

    def test_recovery_does_not_mask_shutdown_of_booted_device(self):
        def fail(*args, **kwargs):
            raise subprocess.CalledProcessError(149, args)
        with self.assertRaises(subprocess.CalledProcessError):
            recover_device(lambda: "Booted", fail)

    def test_seeded_stages_cover_local_and_youtube_without_duplicate(self):
        paste, youtube, notebook, local = seeded_stage_specs()
        self.assertEqual(local[1], ["-only-testing:" + SEEDED_CLASS,
                                    "-skip-testing:" + YOUTUBE_TEST,
                                    "-skip-testing:" + YOUTUBE_PASTE_TEST,
                                    "-skip-testing:" + NOTEBOOK_TEST])
        self.assertEqual(paste[1], ["-only-testing:" + YOUTUBE_PASTE_TEST])
        self.assertEqual(youtube[1], ["-only-testing:" + YOUTUBE_TEST])
        self.assertEqual(notebook[1], ["-only-testing:" + NOTEBOOK_TEST])
        self.assertEqual((paste[2], youtube[2], notebook[2], local[2]), (600, 480, 480, 720))
        # A failed priority stage must leave the gate red even when both
        # independent stages succeed. Never retry the learner assertion.
        events = []
        def fail():
            raise subprocess.TimeoutExpired(["paste"], paste[2])
        failures = run_stages([
            (paste[0], fail), (notebook[0], lambda: events.append("notebook")),
            (local[0], lambda: events.append("local")),
            (youtube[0], lambda: events.append("layout")),
        ], lambda: events.append("recovery"), lambda _: None)
        self.assertEqual(failures, [paste[0]])
        self.assertEqual(events, ["recovery", "notebook", "local", "layout"])

    def test_functional_stage_plan_prioritizes_new_regressions_and_keeps_all_gates(self):
        calls = []
        def action(name):
            return lambda: calls.append(name)
        plan = functional_stage_plan(action("preflight"), action("host"),
                                     action("Files"), action("starter"),
                                     action("export"), action("consent"),
                                     lambda filters, timeout: calls.append((filters, timeout)))
        self.assertEqual([name for name, _ in plan], [
            "simulator install preflight", "host",
            "seeded local learning UI", "YouTube authored bilingual paste and durable review UI",
            "actual Files document import UI", "seeded keyboard and word notebook UI",
            "YouTube link recovery and layout UI", "fresh offline starter UI",
            "starter screenshot export", "normal speech consent UI",
        ])
        self.assertEqual(run_stages(plan, lambda: self.fail("no recovery"), lambda _: None), [])
        self.assertEqual(calls, ["preflight", "host",
            (["-only-testing:" + SEEDED_CLASS, "-skip-testing:" + YOUTUBE_TEST,
              "-skip-testing:" + YOUTUBE_PASTE_TEST, "-skip-testing:" + NOTEBOOK_TEST], 720),
            (["-only-testing:" + YOUTUBE_PASTE_TEST], 600),
            "Files", (["-only-testing:" + NOTEBOOK_TEST], 480),
            (["-only-testing:" + YOUTUBE_TEST], 480), "starter", "export", "consent"])

    def test_exhausted_budget_records_remaining_gates_without_start_or_recovery(self):
        clock = [0]
        events = []
        budget = SimulatorBudget(20, now=lambda: clock[0])
        def finished():
            clock[0] = 18
        failures = run_stages([
            ("past genuine assertion", finished),
            ("Files", lambda: self.fail("must not launch with 2 seconds")),
            ("consent", lambda: self.fail("must not launch with 2 seconds")),
        ], lambda: self.fail("no failed simulator to recover"), lambda _: None,
            checkpoint=lambda name, status: events.append((name, status)), budget=budget)
        self.assertEqual(failures, ["Files (not run)", "consent (not run)"])
        self.assertEqual(events, [("past genuine assertion", "started"),
                                  ("past genuine assertion", "passed"),
                                  ("Files", "not_run"), ("consent", "not_run")])

    def test_unlimited_budget_keeps_all_required_stages(self):
        events = []
        failures = run_stages([
            ("Files", lambda: events.append("Files")),
            ("notebook", lambda: events.append("notebook")),
        ], lambda: self.fail("no recovery"), lambda _: None, budget=SimulatorBudget())
        self.assertEqual(failures, [])
        self.assertEqual(events, ["Files", "notebook"])

    def test_success_does_not_recover(self):
        events = []
        self.assertEqual(run_stages([
            ("starter", lambda: events.append("starter")),
            ("consent", lambda: events.append("consent")),
        ], lambda: self.fail("unexpected recovery"), lambda _: None), [])
        self.assertEqual(events, ["starter", "consent"])


if __name__ == "__main__":
    if sys.argv[1:] == ["--self-test"]:
        unittest.main(argv=[sys.argv[0]])
    elif sys.argv[1:] == ["--listing-only"]:
        main(listing=True)
    elif not sys.argv[1:]:
        main()
    else:
        raise SystemExit("usage: run-simulator-checks.py [--self-test | --listing-only]")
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


def run_stages(stages, recover, run_log=print):
    """Keep every failure; recover the disposable simulator before the next stage."""
    failures = []
    for index, (name, action) in enumerate(stages):
        try:
            action()
        except (subprocess.CalledProcessError, subprocess.TimeoutExpired) as error:
            run_log(f"NATIVE_STAGE_FAILED {name}: {error}")
            failures.append(name)
            if index + 1 < len(stages):
                try:
                    recover()
                except (subprocess.CalledProcessError, subprocess.TimeoutExpired) as recovery_error:
                    run_log(f"NATIVE_SIMULATOR_RECOVERY_FAILED: {recovery_error}")
                    failures.append("simulator recovery")
                    failures.extend(f"{remaining} (not run)" for remaining, _ in stages[index + 1:])
                    break
        else:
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


def query_device_state(udid, check_output=subprocess.check_output, pause=time.sleep):
    """A read-only CoreSimulator query can stall while SpringBoard warms up.

    Retry only the observed subprocess timeout, with a strict total bound.
    Never infer Booted from bootstatus alone or retry a failed learner test.
    """
    command = ["xcrun", "simctl", "list", "devices", "available", "-j"]
    for attempt, timeout in enumerate((45, 90, 90), start=1):
        try:
            output = check_output(command, text=True, timeout=timeout)
        except subprocess.TimeoutExpired:
            print(f"NATIVE_SIMULATOR_STATE_QUERY_TIMEOUT {attempt}/3", flush=True)
            if attempt == 3:
                raise
            pause(5)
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


def prepare_first_ui(reboot, reinstall):
    """Start Files UI from a new simulator session, not host-test AX state."""
    reboot()
    reinstall()


# Keep the slow WebKit/rotation probe independent of the local learning suite.
# The local suite includes any new tests added to its class unless explicitly
# selected for another mandatory stage.
SEEDED_CLASS = "NativeLessonUITests/NativeLessonUITests"
YOUTUBE_TEST = SEEDED_CLASS + "/testYouTubeLinkEntryAndReopenWithoutCaptions"


def prebuilt_test_command(base, filters):
    """Reuse the exact-SHA test products built once by the CI workflow."""
    return [*base, *filters, "test-without-building"]


def seeded_stage_specs():
    return [
        ("seeded local learning UI",
         ["-only-testing:" + SEEDED_CLASS, "-skip-testing:" + YOUTUBE_TEST], 720),
        ("YouTube link recovery and layout UI",
         ["-only-testing:" + YOUTUBE_TEST], 480),
    ]


def main():
    family = os.environ["LF_FAMILY"]
    with open("/tmp/lf-devices.json") as handle:
        devices = json.load(handle)["devices"]
    device = next(d for runtime, items in reversed(list(devices.items()))
                  if "iOS" in runtime for d in items
                  if d["name"].startswith(family) and d.get("isAvailable"))
    udid = device["udid"]
    app = "/tmp/linguaflow-ios/Build/Products/Debug-iphonesimulator/LinguaFlow.app"
    bundle = "org.linguaflow.candidate"
    appearance = "light" if family == "iPhone" else "dark"
    result = "/tmp/lf-starter-" + family + ".xcresult"
    attachments = "/tmp/lf-starter-attachments-" + family

    def run(*args, check=True, timeout=None):
        return subprocess.run(args, check=check, timeout=timeout)

    def sim(*args, check=True, timeout=None):
        return run("xcrun", "simctl", args[0], udid, *args[1:], check=check, timeout=timeout)

    def read_state():
        return query_device_state(udid)

    def boot():
        ensure_booted(read_state, sim)

    def recover():
        recover_device(read_state, sim)

    def fresh():
        # xcodebuild can leave the selected device shut down after a passing
        # test; verify current state before trying to uninstall/install.
        ensure_booted(read_state, sim)
        sim("uninstall", bundle, timeout=90)
        install_test_app(sim, app, recover)

    command = ["xcodebuild", "-project", "native/ios/LinguaFlow.xcodeproj",
               "-scheme", "LinguaFlow", "-configuration", "Debug",
               "-destination", "platform=iOS Simulator,id=" + udid,
               "-derivedDataPath", "/tmp/linguaflow-ios", "-parallel-testing-enabled",
               "NO", "CODE_SIGNING_ALLOWED=NO"]

    def preflight():
        prepare_host_install(boot, lambda: install_test_app(sim, app, recover))

    def host():
        run_test_command(prebuilt_test_command(command, ["-only-testing:NativeLessonTests"]), 900)

    def starter():
        fresh()
        sim("ui", "appearance", appearance)
        run_test_command(prebuilt_test_command(command, ["-resultBundlePath", result,
            "-only-testing:NativeLessonUITests/OfflineStarterUITests"]), 600)

    # Export only after a passing starter test. Failure remains a gate.
    def screenshots():
        try:
            run("xcrun", "xcresulttool", "export", "attachments", "--path",
                result, "--output-path", attachments)
            run("python3", "native/ios/Tests/export-starter-screenshots.py",
                attachments, "/tmp/lf-starter-screenshots", family)
        except subprocess.CalledProcessError:
            run("python3", "native/ios/Tests/export-starter-screenshots.py",
                "--quarantine", attachments, "/tmp/lf-starter-screenshot-diagnostics",
                family, check=False)
            raise

    def starter_with_evidence():
        starter()
        screenshots()

    def seeded(filters, timeout):
        fresh()
        run("python3", "native/ios/Tests/seed-ui-lesson.py", udid)
        sim("ui", "appearance", appearance)
        print("NATIVE_UI_APPEARANCE", family, appearance, flush=True)
        try:
            run_test_command(prebuilt_test_command(command, filters), timeout)
        finally:
            # Only opt-in, numeric/boolean fixture diagnostics; no learner content.
            sim("spawn", "log", "show", "--last", "20m", "--style", "compact",
                "--predicate", 'subsystem == "org.linguaflow.candidate.diagnostics"', check=False)

    def files_import():
        if fixture_build_error is not None:
            raise fixture_build_error
        # Xcode host tests finished but the next UI runner sometimes could not
        # initialize AX. Reboot before the first UI gate, never retry an assertion.
        prepare_first_ui(recover, fresh)
        # Stage original fixture files in a separate simulator-only app.
        # The learner selects them via the actual system Files picker, not
        # an import from LinguaFlow's own provider or a callback bypass.
        run("python3", "native/ios/Tests/prepare-files-fixture-host.py", "--install", udid, fixture_app)
        sim("ui", "appearance", appearance)
        try:
            run_test_command(prebuilt_test_command(command, ["-only-testing:NativeLessonUITests/FilesImportUITests"]), 900)
        finally:
            # Only opt-in, numeric/boolean fixture diagnostics; no learner content.
            sim("spawn", "log", "show", "--last", "20m", "--style", "compact",
                "--predicate", 'subsystem == "org.linguaflow.candidate.diagnostics"', check=False)

    def consent():
        fresh()
        # Normal system permission UI only; never edit TCC or grant permission.
        try:
            run_test_command(prebuilt_test_command(command, ["-only-testing:NativeLessonUITests/SpeechConsentUITests"]), 600)
        finally:
            sim("spawn", "log", "show", "--last", "20m", "--style", "compact",
                "--predicate", 'subsystem == "org.linguaflow.candidate.diagnostics"', check=False)

    # Compile before simulator boot. A build failure stays red for
    # Files while independent learner checks still run.
    fixture_workspace = tempfile.TemporaryDirectory()
    fixture_app = str(pathlib.Path(fixture_workspace.name) / "FixtureHost.app")
    fixture_build_error = None
    try:
        run("python3", "native/ios/Tests/prepare-files-fixture-host.py", "--build", fixture_app, timeout=360)
    except (subprocess.CalledProcessError, subprocess.TimeoutExpired) as error:
        fixture_build_error = error
        print("NATIVE_FILES_FIXTURE_HOST_BUILD_FAILED", error, flush=True)

    print("SIMULATOR SMOKE", device["name"], udid, flush=True)
    try:
        # Hosted XCTest and learner UI stages perform actual app launches.
        # A separate simctl launch/terminate was redundant and could time out
        # before run_stages had a chance to preserve independent evidence.
        failures = run_stages([
            ("simulator install preflight", preflight),
            ("host", host),
            # Run Files on the fresh simulator before lengthy UI/ASR stages.
            # Never omit the subsequent independent learning and consent checks.
            ("actual Files document import UI", files_import),
            ("fresh offline starter and screenshot export", starter_with_evidence),
            ("normal speech consent UI", consent),
            *((name, lambda filters=filters, timeout=timeout: seeded(filters, timeout))
              for name, filters, timeout in seeded_stage_specs()),
        ], recover, lambda message: print(message, flush=True))
        if failures:
            raise SystemExit("Native simulator failures: " + ", ".join(failures))
    finally:
        fixture_workspace.cleanup()
        try:
            sim("shutdown", check=False, timeout=90)
        except subprocess.TimeoutExpired:
            print("NATIVE_SIMULATOR_SHUTDOWN_TIMEOUT", flush=True)


class StageTests(unittest.TestCase):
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

    def test_prebuilt_test_command_preserves_target_filters_and_result_bundle(self):
        base = ["xcodebuild", "-scheme", "LinguaFlow", "-destination", "platform=iOS Simulator,id=one"]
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
        local, youtube = seeded_stage_specs()
        self.assertEqual(local[1], ["-only-testing:" + SEEDED_CLASS,
                                    "-skip-testing:" + YOUTUBE_TEST])
        self.assertEqual(youtube[1], ["-only-testing:" + YOUTUBE_TEST])
        self.assertEqual((local[2], youtube[2]), (720, 480))
        # A failed local stage must still run the independent YouTube stage,
        # but leave the original failure in the final gate.
        events = []
        def fail():
            raise subprocess.TimeoutExpired(["local"], local[2])
        failures = run_stages([
            (local[0], fail), (youtube[0], lambda: events.append("youtube")),
        ], lambda: events.append("recovery"), lambda _: None)
        self.assertEqual(failures, [local[0]])
        self.assertEqual(events, ["recovery", "youtube"])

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
    elif not sys.argv[1:]:
        main()
    else:
        raise SystemExit("usage: run-simulator-checks.py [--self-test]")

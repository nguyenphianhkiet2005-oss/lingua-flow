import XCTest
import CoreGraphics
import UIKit

// Scroll the sheet itself, never its background (regular-width iPad sheets do not cover the screen).
private func revealDetail(_ element: XCUIElement, in app: XCUIApplication, fullyVisible: Bool = false,
                          file: StaticString = #filePath, line: UInt = #line) {
    let sheet = app.scrollViews["detail-scroll"]
    XCTAssertTrue(sheet.waitForExistence(timeout: 5), file: file, line: line)
    let reached = boundedReveal(maxSwipes: 6, isHittable: {
        element.isHittable && (!fullyVisible || sheet.frame.insetBy(dx: -1, dy: -1).contains(element.frame))
    }) {
        // A floating sheet may retain its previous scroll offset on reopen.
        if element.exists && element.frame.midY < sheet.frame.midY {
            sheet.swipeDown()
        } else {
            sheet.swipeUp()
        }
    }
    XCTAssertTrue(reached, "Detail control must be reachable inside its sheet", file: file, line: line)
}

// Fixed sheet actions should never require scrolling through the caption or editor.
private func readyDetailAction(_ element: XCUIElement, in app: XCUIApplication, file: StaticString = #filePath, line: UInt = #line) {
    let ready = XCTNSPredicateExpectation(predicate: NSPredicate { _, _ in
        element.exists && element.isHittable
    }, object: nil)
    XCTAssertEqual(XCTWaiter.wait(for: [ready], timeout: 15), .completed,
                   "Fixed detail action must be reachable without scrolling", file: file, line: line)
    XCTAssertGreaterThanOrEqual(element.frame.width, 44, file: file, line: line)
    XCTAssertGreaterThanOrEqual(element.frame.height, 44, file: file, line: line)
    XCTAssertTrue(app.frame.insetBy(dx: -1, dy: -1).contains(element.frame), file: file, line: line)
}

final class NativeLessonUITests: XCTestCase {
    // CI seeds an authored speech lesson in a fresh simulator's own app sandbox.
    // This is a real native UI regression of reopen, seek, sheet, save, repeat and review.
    // It does not test the Files picker or claim machine-translation accuracy.
    @MainActor
    func testNativeTouchStudyAndReopen() throws {
        continueAfterFailure = false
        let app = XCUIApplication()
        XCUIDevice.shared.orientation = .portrait
        app.launchArguments.append("--lf-ui-diagnostics")
        app.launch()
        let seek = app.buttons["seek-cue-1"]
        XCTAssertTrue(seek.waitForExistence(timeout: 15))
        let transcript = app.scrollViews["lesson-transcript"]
        XCTAssertTrue(transcript.waitForExistence(timeout: 5))
        XCTAssertTrue(boundedReveal(maxSwipes: 3, isHittable: { seek.isHittable }) { transcript.swipeUp() }, "Transcript must expose the second caption in portrait")
        seek.tap()
        let active = app.staticTexts["active-caption"]
        let expectation = XCTNSPredicateExpectation(predicate: NSPredicate(format: "label == %@", "The cable is exactly two meters long. Before you connect the sensor, check both ends for damage, leave room beside the wall, and make sure the power is off."), object: active)
        XCTAssertEqual(XCTWaiter.wait(for: [expectation], timeout: 8), .completed,
                       "Autoplay did not expose the second caption. UI: " + app.debugDescription)
        let detail = app.buttons["detail-cue-1"]
        XCTAssertTrue(detail.waitForExistence(timeout: 5))
        detail.tap()
        XCTAssertEqual(app.staticTexts["detail-source"].label, "The cable is exactly two meters long. Before you connect the sensor, check both ends for damage, leave room beside the wall, and make sure the power is off.")
        XCTAssertEqual(app.staticTexts["detail-translation"].label, "Sợi cáp dài đúng hai mét. Trước khi nối cảm biến, hãy kiểm tra xem hai đầu có hư hỏng không, chừa khoảng trống cạnh tường và bảo đảm nguồn điện đã tắt.")
        let save = app.buttons["detail-save"]
        readyDetailAction(save, in: app)
        XCTAssertEqual(save.label, "Lưu câu")
        save.tap()
        XCTAssertEqual(save.label, "Bỏ lưu câu")
        let repeatButton = app.buttons["detail-repeat"]
        XCTAssertTrue(repeatButton.isHittable, "Repeat must be immediately reachable")
        repeatButton.tap()
        let stop = app.buttons["stop-repeat"]
        XCTAssertTrue(stop.waitForExistence(timeout: 5))
        stop.tap()
        let reopen = app.buttons["open-review"]
        XCTAssertTrue(reopen.waitForExistence(timeout: 5))
        reopen.tap()
        XCTAssertTrue(app.staticTexts["review-source-1"].waitForExistence(timeout: 5))
        XCTAssertEqual(app.staticTexts["review-source-1"].label, "The cable is exactly two meters long. Before you connect the sensor, check both ends for damage, leave room beside the wall, and make sure the power is off.")
        XCTAssertEqual(app.staticTexts["review-translation-1"].label, "Sợi cáp dài đúng hai mét. Trước khi nối cảm biến, hãy kiểm tra xem hai đầu có hư hỏng không, chừa khoảng trống cạnh tường và bảo đảm nguồn điện đã tắt.")
        // Functional gate only. Screenshot transport timed out here on iPad
        // after actual seek, sheet, save, repeat and review. The independent
        // OfflineStarterUITests still require real screenshots and contrast.
        print("NATIVE_TOUCH_FLOW review before relaunch")
        app.terminate()
        app.launch()
        XCTAssertTrue(app.buttons["open-review"].waitForExistence(timeout: 15))
        app.buttons["open-review"].tap()
        XCTAssertTrue(app.staticTexts["review-source-1"].waitForExistence(timeout: 5))
        XCTAssertEqual(app.staticTexts["review-source-1"].label, "The cable is exactly two meters long. Before you connect the sensor, check both ends for damage, leave room beside the wall, and make sure the power is off.")
        XCTAssertEqual(app.staticTexts["review-translation-1"].label, "Sợi cáp dài đúng hai mét. Trước khi nối cảm biến, hãy kiểm tra xem hai đầu có hư hỏng không, chừa khoảng trống cạnh tường và bảo đảm nguồn điện đã tắt.")
        print("NATIVE_TOUCH_FLOW exact bilingual review survives relaunch")
        app.buttons["Đóng"].tap()
        let reviewDismissed = XCTNSPredicateExpectation(predicate: NSPredicate(format: "exists == false"), object: app.staticTexts["review-source-1"])
        XCTAssertEqual(XCTWaiter.wait(for: [reviewDismissed], timeout: 20), .completed)
        XCUIDevice.shared.orientation = .landscapeLeft
        let rotated = XCTNSPredicateExpectation(predicate: NSPredicate { _, _ in
            app.frame.width > app.frame.height
        }, object: nil)
        XCTAssertEqual(XCTWaiter.wait(for: [rotated], timeout: 35), .completed)
        XCTAssertTrue(app.buttons["detail-cue-1"].waitForExistence(timeout: 8))
        print("NATIVE_TOUCH_FLOW saved cue survives relaunch, actual landscape window and transcript present")
        // Keep the mandatory privacy assertion, but don't let a slow
        // unrelated modal prevent the actual learner sequence from running.
        // Still fail this XCTest if the privacy screen cannot be opened.
        XCUIDevice.shared.orientation = .portrait
        let playPause = app.buttons["local-play-pause"]
        XCTAssertTrue(playPause.waitForExistence(timeout: 15))
        XCTAssertEqual(playPause.label, "Phát", "Reopened paused lesson must advertise Play")
        let information = app.buttons["open-information"]
        XCTAssertTrue(information.waitForExistence(timeout: 15))
        information.tap()
        let privacy = app.staticTexts.containing(NSPredicate(format: "label CONTAINS %@", "Không cần tài khoản.")).firstMatch
        XCTAssertTrue(privacy.waitForExistence(timeout: 15),
                      "Privacy content must actually appear after opening. UI: " + app.debugDescription)
        XCTAssertTrue(app.navigationBars["Quyền riêng tư"].waitForExistence(timeout: 5))
        let closeInformation = app.buttons["close-information"]
        XCTAssertTrue(closeInformation.isHittable)
        closeInformation.tap()
        XCTAssertTrue(app.buttons["seek-cue-1"].waitForExistence(timeout: 15))
        let dismissed = XCTNSPredicateExpectation(predicate: NSPredicate(format: "exists == false"), object: privacy)
        XCTAssertEqual(XCTWaiter.wait(for: [dismissed], timeout: 15), .completed)
        print("NATIVE_PRIVACY_FLOW actual content viewed and dismissed")
    }

    // This test exercises native link entry, a clear error, and durable empty
    // lesson recovery. It deliberately does not claim live YouTube playback.
    @MainActor
    func testYouTubeLinkEntryAndReopenWithoutCaptions() throws {
        continueAfterFailure = false
        let app = XCUIApplication()
        XCUIDevice.shared.orientation = .portrait
        app.launch()
        let library = app.buttons["Thư viện"]
        if library.waitForExistence(timeout: 5) { library.tap() }
        let link = app.buttons["Học bằng link YouTube"]
        XCTAssertTrue(link.waitForExistence(timeout: 10))
        link.tap()
        let input = app.textFields["youtube-link-input"]
        XCTAssertTrue(input.waitForExistence(timeout: 10))
        input.tap()
        input.typeText("https://www.youtube.com/playlist?list=example")
        app.buttons["youtube-open-link"].tap()
        let validation = app.staticTexts["youtube-link-error"]
        XCTAssertTrue(validation.waitForExistence(timeout: 5))
        XCTAssertTrue(validation.label.contains("chưa nhập cả playlist"))
        XCTAssertFalse(app.alerts.firstMatch.exists, "Link validation must not interrupt editing with a modal")
        XCTAssertEqual(input.value as? String, "https://www.youtube.com/playlist?list=example", "Preserve rejected input for correction")
        // Official IFrame API documentation example; no captions fabricated.
        let clear = app.buttons["youtube-clear-link"]
        XCTAssertTrue(clear.waitForExistence(timeout: 5))
        clear.tap()
        let cleared = input.value as? String ?? ""
        XCTAssertTrue(cleared.isEmpty || cleared == "Dán liên kết video", "Clear must remove the previous link completely")
        XCTAssertFalse(validation.exists, "Clear must remove the stale validation message")
        // The system clipboard is prepared on the disposable simulator.
        // A real paste gesture must replace only the empty draft.
        let clipboard = app.buttons["youtube-link-paste-clipboard"]
        XCTAssertTrue(clipboard.waitForExistence(timeout: 10))
        XCTAssertTrue(clipboard.isHittable && clipboard.isEnabled)
        clipboard.tap()
        let destination = "LinguaFlow QA video https://youtu.be/M7lc1UVf-VE"
        let pasted = XCTNSPredicateExpectation(predicate: NSPredicate { _, _ in
            (input.value as? String) == destination
        }, object: nil)
        XCTAssertEqual(XCTWaiter.wait(for: [pasted], timeout: 35), .completed,
                       "Explicit system paste must retain the complete shared title and URL")
        XCTAssertFalse(clipboard.isEnabled, "An existing link must not be overwritten")
        app.buttons["youtube-open-link"].tap()
        XCTAssertFalse(app.alerts.firstMatch.exists, "A valid replacement video URL must not show an import error")
        XCTAssertFalse(validation.exists, "A valid replacement must not retain rejected-link guidance")
        let captionButton = app.buttons["youtube-add-english"]
        XCTAssertTrue(captionButton.waitForExistence(timeout: 15))
        XCTAssertTrue(captionButton.isHittable, "Empty-caption recovery must be reachable without the keyboard")
        let captionScroll = app.scrollViews["youtube-transcript"]
        XCTAssertTrue(captionScroll.waitForExistence(timeout: 5))
        let embedded = app.webViews.firstMatch
        XCTAssertTrue(embedded.waitForExistence(timeout: 10), "The official player region must exist even when network playback is unavailable")
        XCTAssertGreaterThanOrEqual(embedded.frame.width, 199)
        XCTAssertGreaterThanOrEqual(embedded.frame.height, 199)
        XCTAssertLessThanOrEqual(embedded.frame.maxY, captionScroll.frame.minY + 2,
                                  "Portrait YouTube player must be above full-width captions")
        app.terminate()
        app.launch()
        if library.waitForExistence(timeout: 5) { library.tap() }
        XCTAssertTrue(link.waitForExistence(timeout: 10))
        link.tap()
        let saved = app.buttons["youtube-reopen-M7lc1UVf-VE"]
        XCTAssertTrue(saved.waitForExistence(timeout: 10))
        saved.tap()
        XCTAssertTrue(captionButton.waitForExistence(timeout: 15))
        XCTAssertGreaterThanOrEqual(captionScroll.frame.width, app.frame.width * 0.85,
                                    "Portrait captions should use the available width")
        if app.frame.width >= 700 {
            XCUIDevice.shared.orientation = .landscapeLeft
            // WebKit accessibility snapshots can each take several seconds on a
            // loaded simulator. Wait for the rotation separately; then verify
            // actual non-overlapping player and caption geometry, not a layout flag.
            let rotated = XCTNSPredicateExpectation(predicate: NSPredicate { _, _ in
                let frame = app.frame
                return frame.width > frame.height
            }, object: nil)
            XCTAssertEqual(XCTWaiter.wait(for: [rotated], timeout: 45), .completed,
                           "Tablet must actually rotate to landscape")
            let wide = XCTNSPredicateExpectation(predicate: NSPredicate { _, _ in
                let window = app.frame
                guard window.width > window.height, captionScroll.exists, embedded.exists else { return false }
                let captions = captionScroll.frame
                let video = embedded.frame
                print("NATIVE_YOUTUBE_LAYOUT landscape window=\(window) video=\(video) captions=\(captions)")
                return video.width >= 199 && video.height >= 199 &&
                    captions.width > 0 && captions.minX >= window.width * 0.4 &&
                    video.maxX <= captions.minX + 2
            }, object: nil)
            let wideResult = XCTWaiter.wait(for: [wide], timeout: 60)
            if wideResult != .completed {
                let diagnostic = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
                diagnostic.name = "Unverified YouTube landscape layout"
                diagnostic.lifetime = .keepAlways
                add(diagnostic)
            }
            XCTAssertEqual(wideResult, .completed,
                           "Wide tablet must arrange player and transcript side by side")
            XCTAssertTrue(captionButton.isHittable)
            XCUIDevice.shared.orientation = .portrait
        }
        // A learner who already tried the normal player can switch into
        // caption preparation without leaving or creating another lesson.
        let prepareCurrent = app.buttons["youtube-prepare-current"]
        XCTAssertTrue(prepareCurrent.waitForExistence(timeout: 10))
        if !prepareCurrent.isHittable { captionScroll.swipeUp() }
        XCTAssertTrue(prepareCurrent.isHittable)
        prepareCurrent.tap()
        XCTAssertTrue(app.staticTexts["youtube-prepare-title"].waitForExistence(timeout: 10))
        XCTAssertFalse(app.webViews.firstMatch.exists, "Current player must be detached in caption preparation")
        XCTAssertTrue(captionButton.exists)
        XCTAssertTrue(app.buttons["youtube-resume-player"].exists)
        print("NATIVE_YOUTUBE_LINK_FLOW playlist rejected; lesson reopened source-empty; adaptive layout and in-place preparation checked; live playback not asserted")

    }

    // Independent fresh-simulator stage: prioritize learner-entered bilingual
    // captions and durable review before the slower rotation/layout scenario.
    // No network caption access, fake media clock, or seeded YouTube shelf.
    @MainActor
    func testYouTubeAuthoredCaptionPasteAndReviewAfterRelaunch() throws {
        continueAfterFailure = false
        let app = XCUIApplication()
        app.launchArguments += ["--lf-ui-diagnostics"]
        XCUIDevice.shared.orientation = .portrait
        app.launch()
        let library = app.buttons["Thư viện"]
        if library.waitForExistence(timeout: 5) { library.tap() }
        let link = app.buttons["Học bằng link YouTube"]
        XCTAssertTrue(link.waitForExistence(timeout: 10))
        link.tap()
        let input = app.textFields["youtube-link-input"]
        XCTAssertTrue(input.waitForExistence(timeout: 10))
        input.tap()
        let destination = "https://youtu.be/M7lc1UVf-VE"
        input.typeText(destination)
        XCTAssertEqual(input.value as? String, destination)
        // This is an explicit learner-facing route, not a test-only flag.
        // The regular direct-open and native player geometry are still covered
        // by testYouTubeLinkEntryAndReopenWithoutCaptions.
        app.buttons["youtube-prepare-link"].tap()
        XCTAssertTrue(app.staticTexts["youtube-prepare-title"].waitForExistence(timeout: 10))
        XCTAssertTrue(app.buttons["youtube-resume-player"].exists)
        XCTAssertFalse(app.webViews.firstMatch.exists, "Preparing captions must not load remote playback")
        // The transcript and its reachable paste action are the positive proof
        // of successful navigation. A global Alert query took 49 seconds on
        // run 52711253936 before reaching the editor; its cause has not been established.
        let captionScroll = app.scrollViews["youtube-transcript"]
        XCTAssertTrue(captionScroll.waitForExistence(timeout: 15))
        print("NATIVE_YOUTUBE_PASTE_STAGE opened transcript")
        let saved = app.buttons["youtube-reopen-M7lc1UVf-VE"]

        // Test-only authored text: deliberately not represented as captions of the
        // remote video. This exercises the learner-input and persistence UI, not
        // live playback, remote caption rights, or machine translation.
        let pasteEN = app.buttons["youtube-paste-english"]
        let pasteVI = app.buttons["youtube-paste-vietnamese"]
        let field = app.textViews["youtube-caption-paste-text"]
        let submit = app.buttons["youtube-caption-paste-save"]
        func reveal(_ element: XCUIElement) {
            for _ in 0..<5 {
                if element.isHittable { return }
                if element.exists && element.frame.midY < captionScroll.frame.midY { captionScroll.swipeDown() }
                else { captionScroll.swipeUp() }
            }
            XCTAssertTrue(element.isHittable)
        }
        func enter(_ value: String, stage: String) {
            XCTAssertTrue(field.waitForExistence(timeout: 10))
            XCTAssertFalse(submit.isEnabled, "Empty pasted text cannot be saved")
            field.tap()
            print("NATIVE_YOUTUBE_PASTE_STAGE \(stage) editor focused")
            field.typeText(value)
            XCTAssertTrue((field.value as? String)?.contains(value.trimmingCharacters(in: .whitespacesAndNewlines)) == true,
                          "The system editor must receive the entire timed text")
            // Save must be reachable directly from the active editor,
            // without a separate keyboard-dismiss action.
            XCTAssertTrue(submit.isHittable, "Save must remain reachable while editing")
            print("NATIVE_YOUTUBE_PASTE_STAGE \(stage) input verified")
            submit.tap()
        }
        reveal(pasteEN)
        pasteEN.tap()
        enter("untimed text", stage: "invalid")
        XCTAssertTrue(app.staticTexts["youtube-caption-paste-error"].waitForExistence(timeout: 10))
        XCTAssertEqual(field.value as? String, "untimed text", "Validation must preserve the typed draft")
        let clearDraft = app.buttons["youtube-caption-paste-clear"]
        XCTAssertTrue(clearDraft.isHittable, "Rejected input must be correctable in the same editor")
        clearDraft.tap()
        XCTAssertTrue(field.exists, "Clearing the draft must not dismiss the editor")
        XCTAssertFalse(submit.isEnabled, "Clearing a rejected draft must disable Save")
        XCTAssertFalse(app.staticTexts["youtube-caption-paste-error"].exists, "Clear must remove stale validation")
        XCTAssertTrue(app.staticTexts["youtube-caption-paste-help"].exists, "Manual system editor paste recovery must be explained")
        // The disposable simulator clipboard contains the authored SRT.
        // Require the actual system-mediated paste gesture, not a test-only
        // callback, and verify exact content before committing it.
        let clipboard = app.buttons["youtube-caption-paste-clipboard"]
        XCTAssertTrue(clipboard.waitForExistence(timeout: 10))
        XCTAssertTrue(clipboard.isHittable)
        XCTAssertTrue(clipboard.isEnabled, "Clipboard must be available after clearing rejected text")
        clipboard.tap()
        let accepted = app.staticTexts["youtube-caption-paste-accepted"]
        XCTAssertTrue(accepted.waitForExistence(timeout: 35),
                      "The user must see that the system paste callback accepted a draft")
        let expectedEnglish = "1\n00:00:01,000 --> 00:00:03,000\nThe video is for Anna."
        let pastedEnglish = XCTNSPredicateExpectation(predicate: NSPredicate { _, _ in
            // Native accessibility can include a final newline or CRLF;
            // preserve every other character, including the cue timing.
            (field.value as? String)?.replacingOccurrences(of: "\r\n", with: "\n")
                .trimmingCharacters(in: .newlines) == expectedEnglish
        }, object: nil)
        let pasteResult = XCTWaiter.wait(for: [pastedEnglish], timeout: 15)
        XCTAssertEqual(pasteResult, .completed,
                       "System Paste must insert the authored clipboard SRT; observed QA value: \(String(reflecting: field.value))")
        XCTAssertTrue(clearDraft.exists, "A successful paste can also be explicitly cleared")
        XCTAssertFalse(clipboard.isEnabled, "Paste must not replace a nonempty draft")
        XCTAssertTrue(submit.isHittable && submit.isEnabled)
        print("NATIVE_YOUTUBE_PASTE_STAGE english clipboard verified")
        submit.tap()
        let englishSheetDismissed = XCTNSPredicateExpectation(predicate: NSPredicate(format: "exists == false"), object: field)
        XCTAssertEqual(XCTWaiter.wait(for: [englishSheetDismissed], timeout: 20), .completed,
                       "English save must dismiss the editor; do not confuse a retained draft with an offscreen action")
        XCTAssertTrue(captionScroll.waitForExistence(timeout: 15))
        // Lazy transcript controls can initially be outside the AX viewport.
        // Scroll to the actual button rather than assuming it already exists.
        reveal(pasteVI)
        pasteVI.tap()
        enter("WEBVTT\n\n00:00:01.000 --> 00:00:03.000\nVideo cho Anna.", stage: "vietnamese")
        let cue = app.buttons["youtube-cue-0"]
        XCTAssertTrue(cue.waitForExistence(timeout: 15))
        reveal(cue)
        XCTAssertTrue(cue.label.contains("The video is for Anna."))
        XCTAssertTrue(cue.label.contains("Video cho Anna."))
        // Save directly from the transcript, without seeking/expanding a row.
        let save = app.buttons["youtube-save-0"]
        reveal(save)
        XCTAssertEqual(save.label, "Lưu câu")
        save.tap()
        XCTAssertEqual(save.label, "Bỏ lưu")
        app.terminate()
        app.launch()
        if library.waitForExistence(timeout: 5) { library.tap() }
        XCTAssertTrue(link.waitForExistence(timeout: 10))
        link.tap()
        // Prove durable learner text without depending on a remote player
        // initialization. Then separately preserve the original video reopen
        // and saved-review assertions as a mandatory part of this test.
        let offline = app.buttons["youtube-offline-review-M7lc1UVf-VE"]
        XCTAssertTrue(offline.waitForExistence(timeout: 10))
        offline.tap()
        XCTAssertTrue(app.staticTexts["youtube-offline-review-title"].waitForExistence(timeout: 10))
        XCTAssertTrue(app.buttons["youtube-resume-player"].exists)
        let offlineFilter = app.buttons["youtube-saved-only"]
        XCTAssertTrue(offlineFilter.waitForExistence(timeout: 10))
        XCTAssertEqual(offlineFilter.value as? String, "Bật")
        XCTAssertTrue(cue.waitForExistence(timeout: 10))
        XCTAssertTrue(cue.label.contains("The video is for Anna."))
        XCTAssertTrue(cue.label.contains("Video cho Anna."))
        print("NATIVE_YOUTUBE_PASTE_STAGE durable offline cue verified after relaunch")
        app.buttons["Link khác"].tap()
        XCTAssertTrue(saved.waitForExistence(timeout: 10))
        saved.tap()
        print("NATIVE_YOUTUBE_PASTE_STAGE ordinary reopen tapped")
        // On two exact iPhone runs, the global Switch query stalled immediately
        // after resolving the remote WebView. Inspect the native transcript
        // first, scope its controls to that scroll view, then independently
        // require the actual WebView. No retry or fixture-player substitution.
        XCTAssertTrue(captionScroll.waitForExistence(timeout: 15), "Ordinary reopen must show the native transcript")
        let savedOnly = app.buttons["youtube-saved-only"]
        XCTAssertTrue(savedOnly.waitForExistence(timeout: 15))
        XCTAssertTrue(savedOnly.isHittable, "Fixed review control must not require scrolling")
        XCTAssertFalse(savedOnly.frame.intersects(captionScroll.frame), "Review control must stay outside the scrolling transcript")
        XCTAssertEqual(savedOnly.value as? String, "Tắt", "Ordinary reopen should start in the unfiltered transcript")
        XCTAssertGreaterThanOrEqual(savedOnly.frame.height, 44)
        // Tap the label-side of the entire review row, not a tiny switch knob.
        savedOnly.coordinate(withNormalizedOffset: CGVector(dx: 0.25, dy: 0.5)).tap()
        let reviewEnabled = XCTNSPredicateExpectation(predicate: NSPredicate { _, _ in
            (savedOnly.value as? String) == "Bật"
        }, object: nil)
        XCTAssertEqual(XCTWaiter.wait(for: [reviewEnabled], timeout: 15), .completed,
                       "Saved review must actually turn on after a single touch")
        let reopenedCue = captionScroll.buttons["youtube-cue-0"]
        XCTAssertTrue(reopenedCue.waitForExistence(timeout: 10))
        let bilingualLabel = reopenedCue.label
        XCTAssertTrue(bilingualLabel.contains("The video is for Anna."))
        XCTAssertTrue(bilingualLabel.contains("Video cho Anna."))
        XCTAssertEqual(captionScroll.buttons["youtube-save-0"].label, "Bỏ lưu")
        print("NATIVE_YOUTUBE_PASTE_STAGE ordinary reopen saved review verified")
        XCTAssertTrue(app.webViews.firstMatch.waitForExistence(timeout: 15), "Ordinary reopen must still construct the official player")
        print("NATIVE_YOUTUBE_PASTED_CAPTIONS rejected untimed draft, entered SRT/VTT, saved and reopened bilingual cue (authored test only)")
        // A complete bilingual lesson must not trap the learner in a slow
        // player. The explicit reading action leaves playback but preserves
        // the full transcript and saved bookmark.
        let readCurrent = captionScroll.buttons["youtube-read-current"]
        reveal(readCurrent)
        readCurrent.tap()
        XCTAssertTrue(app.staticTexts["youtube-offline-read-title"].waitForExistence(timeout: 15))
        XCTAssertTrue(app.buttons["youtube-resume-player"].exists)
        XCTAssertEqual(app.buttons["youtube-saved-only"].value as? String, "Tắt")
        XCTAssertTrue(cue.label.contains("The video is for Anna."))
        XCTAssertTrue(cue.label.contains("Video cho Anna."))
        XCTAssertEqual(save.label, "Bỏ lưu")
        XCTAssertFalse(app.webViews.firstMatch.exists, "Offline full transcript must not retain the player")
        app.buttons["Link khác"].tap()
        let readFromLibrary = app.buttons["youtube-offline-read-M7lc1UVf-VE"]
        XCTAssertTrue(readFromLibrary.waitForExistence(timeout: 10))
        readFromLibrary.tap()
        XCTAssertTrue(app.staticTexts["youtube-offline-read-title"].waitForExistence(timeout: 10))
        XCTAssertEqual(app.buttons["youtube-saved-only"].value as? String, "Tắt")
        XCTAssertTrue(cue.label.contains("Video cho Anna."))
        XCTAssertEqual(save.label, "Bỏ lưu")
        XCTAssertFalse(app.webViews.firstMatch.exists)
        print("NATIVE_YOUTUBE_FULL_OFFLINE_READ player exit and library entry preserve bilingual caption/bookmark")
        // The previous exact run finished all authored assertions but
        // xcodebuild hung during teardown. End this verified offline session
        // explicitly; runner timeout stays a failure, never inferred success.
        app.terminate()
    }

    @MainActor
    func testTranslationCorrectionAndReviewAfterRelaunch() throws {
        continueAfterFailure = false
        let app = XCUIApplication()
        XCUIDevice.shared.orientation = .portrait
        app.launchArguments.append("--lf-ui-diagnostics")
        app.launch()
        // Open the second, source-only lesson seeded from original speech.
        // Save a real cue first; neither paste nor the later correction may
        // erase it. This replaces no actual Files or YouTube gate.
        let library = app.buttons["Thư viện"]
        XCTAssertTrue(library.waitForExistence(timeout: 15))
        library.tap()
        let sourceOnly = app.buttons["Original English-only UI fixture"]
        XCTAssertTrue(sourceOnly.waitForExistence(timeout: 10))
        sourceOnly.tap()
        let transcript = app.scrollViews["lesson-transcript"]
        XCTAssertTrue(transcript.waitForExistence(timeout: 15))
        let pasteVI = app.buttons["paste-lesson-vietnamese"]
        XCTAssertTrue(boundedReveal(maxSwipes: 5, isHittable: { pasteVI.isHittable }) { transcript.swipeDown() }, "Source-only lesson has finished opening")
        let detail = app.buttons["detail-cue-1"]
        func revealRow(_ element: XCUIElement) {
            let reached = boundedReveal(maxSwipes: 5, isHittable: { element.isHittable }) {
                if element.exists && element.frame.midY < transcript.frame.midY { transcript.swipeDown() }
                else { transcript.swipeUp() }
            }
            XCTAssertTrue(reached)
        }
        revealRow(detail)
        detail.tap()
        XCTAssertEqual(app.staticTexts["detail-source"].label, "The cable is exactly two meters long. Before you connect the sensor, check both ends for damage, leave room beside the wall, and make sure the power is off.")
        XCTAssertFalse(app.staticTexts["detail-translation"].exists, "Seeded source-only lesson must not contain a translation")
        let bookmark = app.buttons["detail-save"]
        readyDetailAction(bookmark, in: app)
        XCTAssertEqual(bookmark.label, "Lưu câu")
        bookmark.tap()
        XCTAssertEqual(bookmark.label, "Bỏ lưu câu")
        let close = app.buttons["detail-close"]
        readyDetailAction(close, in: app)
        close.tap()

        // The panel is above the caption rows. It may be outside the current
        // lazy transcript viewport after saving a later cue.
        XCTAssertTrue(boundedReveal(maxSwipes: 5, isHittable: { pasteVI.isHittable }) { transcript.swipeDown() })
        pasteVI.tap()
        let clipboard = app.buttons["local-caption-paste-clipboard"]
        XCTAssertTrue(clipboard.waitForExistence(timeout: 10))
        XCTAssertTrue(clipboard.isEnabled && clipboard.isHittable)
        clipboard.tap()
        XCTAssertTrue(app.staticTexts["local-caption-paste-accepted"].waitForExistence(timeout: 35), "System provider must deliver authored caption; no retry or bypass")
        let pasteField = app.textViews["local-caption-paste-text"]
        XCTAssertTrue((pasteField.value as? String)?.contains("Sợi cáp dài đúng hai mét. Trước khi nối cảm biến, hãy kiểm tra xem hai đầu có hư hỏng không, chừa khoảng trống cạnh tường và bảo đảm nguồn điện đã tắt.") == true)
        let pasteSave = app.buttons["local-caption-paste-save"]
        XCTAssertTrue(pasteSave.isEnabled && pasteSave.isHittable)
        pasteSave.tap()
        let dismissed = XCTNSPredicateExpectation(predicate: NSPredicate(format: "exists == false"), object: pasteField)
        XCTAssertEqual(XCTWaiter.wait(for: [dismissed], timeout: 20), .completed)
        XCTAssertTrue(transcript.waitForExistence(timeout: 15))
        revealRow(detail)
        detail.tap()
        XCTAssertEqual(app.staticTexts["detail-translation"].label, "Sợi cáp dài đúng hai mét. Trước khi nối cảm biến, hãy kiểm tra xem hai đầu có hư hỏng không, chừa khoảng trống cạnh tường và bảo đảm nguồn điện đã tắt.")
        XCTAssertTrue(bookmark.waitForExistence(timeout: 5))
        XCTAssertEqual(bookmark.label, "Bỏ lưu câu")
        print("NATIVE_SAVED_LESSON_PASTE authored Vietnamese accepted in existing source-only lesson, bookmark retained")
        let editor = app.buttons["cue-translation-edit"]
        XCTAssertTrue(editor.waitForExistence(timeout: 5))
        revealDetail(editor, in: app)
        editor.tap()
        let field = app.descendants(matching: .any)["cue-translation-input"].firstMatch
        XCTAssertTrue(field.waitForExistence(timeout: 5))
        revealDetail(field, in: app)
        let save = app.buttons["cue-translation-save"]
        XCTAssertTrue(save.exists)
        XCTAssertFalse(save.isEnabled, "Unchanged translation is not a learner correction")
        field.tap()
        field.typeText(" (2 m)")
        let inputAccepted = XCTNSPredicateExpectation(predicate: NSPredicate { _, _ in
            (field.value as? String)?.contains("2 m") == true
        }, object: nil)
        let waitResult = XCTWaiter.wait(for: [inputAccepted], timeout: 40)
        // On a slow accessibility server the final fresh snapshot can contain
        // the full text even after the waiter deadline. Still require actual
        // accepted input, followed by saved and relaunched visible output.
        let observedValue = field.value as? String
        XCTAssertTrue(waitResult == .completed || observedValue?.contains("2 m") == true,
                      "The editor must actually accept keyboard input before saving; actual fixture value: \(String(describing: observedValue))")
        let corrected = try XCTUnwrap(observedValue)
        let authored = "Sợi cáp dài đúng hai mét. Trước khi nối cảm biến, hãy kiểm tra xem hai đầu có hư hỏng không, chừa khoảng trống cạnh tường và bảo đảm nguồn điện đã tắt."
        // iOS can place the insertion point inside the text on tap. Require
        // precisely the learner's addition and otherwise unchanged text.
        XCTAssertEqual(corrected.replacingOccurrences(of: " (2 m)", with: ""), authored)
        XCTAssertEqual(corrected.count, authored.count + " (2 m)".count)
        revealDetail(save, in: app)
        XCTAssertTrue(save.isHittable && save.isEnabled)
        save.tap()
        let translation = app.staticTexts["detail-translation"]
        XCTAssertTrue(translation.waitForExistence(timeout: 5))
        let persistedCorrection = corrected.trimmingCharacters(in: .whitespacesAndNewlines)
        XCTAssertEqual(translation.label, persistedCorrection, "Saved detail must match the actual accepted draft after documented outer-whitespace normalization")
        let saveCue = app.buttons["detail-save"]
        readyDetailAction(saveCue, in: app)
        if saveCue.label == "Lưu câu" { saveCue.tap() }
        app.terminate()
        app.launch()
        let review = app.buttons["open-review"]
        XCTAssertTrue(review.waitForExistence(timeout: 15))
        review.tap()
        let revised = app.staticTexts["review-translation-1"]
        XCTAssertTrue(revised.waitForExistence(timeout: 5))
        XCTAssertEqual(revised.label, persistedCorrection, "Relaunched review must match the exact accepted draft")
        print("NATIVE_SAVED_LESSON_PASTE_RELAUNCH translated and corrected saved cue visible")
    }

    @MainActor
    func testWordNotebookReviewAfterRelaunch() throws {
        continueAfterFailure = false
        let app = XCUIApplication()
        XCUIDevice.shared.orientation = .portrait
        app.launch()
        let detail = app.buttons["detail-cue-1"]
        XCTAssertTrue(detail.waitForExistence(timeout: 15))
        if !detail.isHittable { app.swipeUp() }
        detail.tap()
        let expectedContext = app.staticTexts["detail-translation"].label
        XCTAssertTrue(expectedContext.hasPrefix("Sợi cáp dài đúng hai mét. Trước khi nối cảm biến, hãy kiểm tra xem hai đầu có hư hỏng không, chừa khoảng trống cạnh tường và bảo đảm nguồn điện đã tắt."))
        let open = app.buttons["cue-word-open"]
        XCTAssertTrue(open.waitForExistence(timeout: 5))
        revealDetail(open, in: app)
        open.tap()
        let word = app.buttons["cue-word-cable"]
        revealDetail(word, in: app)
        XCTAssertTrue(word.waitForExistence(timeout: 5))
        XCTAssertGreaterThanOrEqual(word.frame.width, 44)
        XCTAssertGreaterThanOrEqual(word.frame.height, 44)
        word.tap()
        // Use the authored sentence translation as context, not a fabricated
        // word definition. Type a learner note through the actual editor.
        let context = app.staticTexts["cue-word-context-vi"]
        revealDetail(context, in: app)
        XCTAssertEqual(context.label, expectedContext, "Word context must follow the current sentence translation, including learner edits")
        let field = app.descendants(matching: .any)["cue-word-meaning"].firstMatch
        revealDetail(field, in: app)
        field.tap()
        field.typeText("day cap")
        let typed = XCTNSPredicateExpectation(predicate: NSPredicate { _, _ in
            (field.value as? String)?.contains("day cap") == true
        }, object: nil)
        XCTAssertEqual(XCTWaiter.wait(for: [typed], timeout: 20), .completed,
                       "The note must actually accept text before saving")
        // The first iPhone regression typed successfully but could not reach
        // Done even after six scroll attempts with the keyboard present.
        // Require the action beside the visible field, not another scroll.
        let done = app.buttons["cue-word-meaning-done"]
        let reachable = XCTNSPredicateExpectation(predicate: NSPredicate { _, _ in
            done.exists && done.isHittable
        }, object: nil)
        XCTAssertEqual(XCTWaiter.wait(for: [reachable], timeout: 10), .completed,
                       "Keyboard dismissal must be reachable alongside the focused note editor")
        XCTAssertGreaterThanOrEqual(done.frame.width, 44)
        XCTAssertGreaterThanOrEqual(done.frame.height, 44)
        XCTAssertLessThan(abs(done.frame.minY - field.frame.minY), 44,
                          "Dismissal belongs on the same editor row")
        let softwareKeyboardWasVisible = app.keyboards.firstMatch.exists
        done.tap()
        if softwareKeyboardWasVisible {
            let hidden = XCTNSPredicateExpectation(predicate: NSPredicate { _, _ in
                !app.keyboards.firstMatch.exists
            }, object: nil)
            XCTAssertEqual(XCTWaiter.wait(for: [hidden], timeout: 10), .completed)
        }
        XCTAssertTrue((field.value as? String)?.contains("day cap") == true,
                      "Dismissing the keyboard must retain the typed draft")
        let save = app.buttons["cue-word-save"]
        revealDetail(save, in: app)
        XCTAssertTrue(save.waitForExistence(timeout: 5))
        save.tap()
        XCTAssertEqual(save.label, "Cập nhật từ")
        app.terminate()
        app.launch()
        let review = app.buttons["open-review"]
        XCTAssertTrue(review.waitForExistence(timeout: 15))
        review.tap()
        let saved = app.staticTexts["review-word-cable"]
        if !saved.isHittable { app.swipeUp() }
        XCTAssertTrue(saved.waitForExistence(timeout: 5))
        let meaning = app.staticTexts["review-word-meaning-cable"]
        XCTAssertTrue(meaning.waitForExistence(timeout: 5))
        XCTAssertEqual(meaning.label, "day cap", "Learner note must survive a real relaunch")
    }
}

final class OfflineStarterUITests: XCTestCase {
    @MainActor
    func testOneTapStarterAndWordReview() throws {
        continueAfterFailure = false
        let app = XCUIApplication()
        XCUIDevice.shared.orientation = .portrait
        app.launchArguments.append("--lf-ui-diagnostics")
        app.launch()
        let start = app.buttons["open-starter-lesson"]
        XCTAssertTrue(start.waitForExistence(timeout: 15))
        XCTAssertTrue(start.isHittable, "Starter must be reachable on first launch without scrolling")
        start.tap()
        // Wait for the lesson itself, not for an offscreen LazyVStack row.
        // A slow simulator import or an actual alert is distinguishable from a missing row.
        let scroll = app.scrollViews["lesson-transcript"]
        let opened = scroll.waitForExistence(timeout: 30)
        XCTAssertTrue(opened, "Starter did not open. UI: " + app.debugDescription)
        let seek = app.buttons["seek-cue-1"]
        XCTAssertTrue(boundedReveal(maxSwipes: 4, isHittable: { seek.exists && seek.isHittable }) { scroll.swipeUp() }, "Second starter caption must be reachable. UI: " + app.debugDescription)
        let detail = app.buttons["detail-cue-1"]
        XCTAssertTrue(detail.waitForExistence(timeout: 5))
        XCTAssertTrue(detail.isHittable)
        detail.tap()
        XCTAssertEqual(app.staticTexts["detail-translation"].label, "Nếu một người chỉ đọc báo cáo, hãy cấp quyền đọc, không cấp quyền quản trị.")
        let study = app.buttons["detail-study"]
        XCTAssertTrue(study.waitForExistence(timeout: 5))
        XCTAssertTrue(study.isHittable, "Paused study must be immediately reachable without scrolling the sheet")
        study.tap()
        // The player can publish its new caption before a floating iPad sheet
        // finishes dismissing. Never tap the transcript through a transitioning sheet.
        let firstDismissed = XCTNSPredicateExpectation(predicate: NSPredicate { _, _ in
            !study.exists
        }, object: nil)
        XCTAssertEqual(XCTWaiter.wait(for: [firstDismissed], timeout: 10), .completed,
                       "First sentence sheet did not dismiss. UI: " + app.debugDescription)
        let active = app.staticTexts["active-caption"]
        let caption = XCTNSPredicateExpectation(predicate: NSPredicate(format: "label == %@", "If someone only reads reports, give them read access, not admin access."), object: active)
        XCTAssertEqual(XCTWaiter.wait(for: [caption], timeout: 8), .completed)
        let activeTranslation = app.staticTexts["active-translation"]
        XCTAssertTrue(activeTranslation.waitForExistence(timeout: 5))
        XCTAssertEqual(activeTranslation.label, "Nếu một người chỉ đọc báo cáo, hãy cấp quyền đọc, không cấp quyền quản trị.")
        let transcriptTopBeforeRepeat = scroll.frame.minY
        XCTAssertTrue(boundedReveal(maxSwipes: 3, isHittable: { detail.isHittable }) { scroll.swipeUp() })
        detail.tap()
        let repeatButton = app.buttons["detail-repeat"]
        // Allow the presentation to settle, but never scroll the sheet, tap
        // again, or accept merely existing/offscreen controls.
        let repeatReady = XCTNSPredicateExpectation(predicate: NSPredicate { _, _ in
            repeatButton.exists && repeatButton.isHittable
        }, object: nil)
        // The iPad CI AX hierarchy request itself took over ten seconds;
        // the post-failure dump showed the sheet already rendered. Allow a
        // bounded presentation/AX window but require an actual reachable tap.
        let ready = XCTWaiter.wait(for: [repeatReady], timeout: 35)
        if ready != .completed {
            let diagnostic = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
            diagnostic.name = "Unverified sentence sheet repeat failure"
            diagnostic.lifetime = .keepAlways
            add(diagnostic)
        }
        XCTAssertEqual(ready, .completed,
                       "Repeat must be reachable without scrolling. UI: " + app.debugDescription)
        XCTAssertEqual(app.staticTexts["detail-source"].label, "If someone only reads reports, give them read access, not admin access.",
                       "Repeat must target the selected transcript row")
        XCTAssertTrue(app.frame.insetBy(dx: -1, dy: -1).contains(repeatButton.frame),
                      "Repeat must fit within the app frame")
        XCTAssertGreaterThanOrEqual(repeatButton.frame.height, 44)
        XCTAssertGreaterThanOrEqual(repeatButton.frame.width, 44)
        repeatButton.tap()
        let stop = app.buttons["stop-repeat"]
        XCTAssertTrue(stop.waitForExistence(timeout: 5))
        let repeatDismissed = XCTNSPredicateExpectation(predicate: NSPredicate { _, _ in
            !repeatButton.exists
        }, object: nil)
        XCTAssertEqual(XCTWaiter.wait(for: [repeatDismissed], timeout: 10), .completed,
                       "Repeat sheet did not dismiss. UI: " + app.debugDescription)
        // The repeat seek can round to just before the cue. The empty
        // caption and transient loading states must reserve stable layout.
        XCTAssertEqual(scroll.frame.minY, transcriptTopBeforeRepeat, accuracy: 2,
                       "Starting repeat must not move the transcript vertically")
        // The learner can switch from repeat to deliberate paused study.
        // This also keeps the two real captions stable during screen capture.
        XCTAssertTrue(boundedReveal(maxSwipes: 3, isHittable: { detail.isHittable }) { scroll.swipeUp() })
        detail.tap()
        let studyReady = XCTNSPredicateExpectation(predicate: NSPredicate { _, _ in
            study.exists && study.isHittable
        }, object: nil)
        XCTAssertEqual(XCTWaiter.wait(for: [studyReady], timeout: 35), .completed,
                       "Paused study must be reachable without scrolling the sheet. UI: " + app.debugDescription)
        XCTAssertEqual(app.staticTexts["detail-source"].label, "If someone only reads reports, give them read access, not admin access.",
                       "The row must not move under the tap during repeat")
        study.tap()
        let portraitCaption = XCTNSPredicateExpectation(predicate: NSPredicate(format: "label == %@", "If someone only reads reports, give them read access, not admin access."), object: active)
        XCTAssertEqual(XCTWaiter.wait(for: [portraitCaption], timeout: 8), .completed,
                       "Paused study after repeat did not settle. UI: " + app.debugDescription)
        XCTAssertFalse(stop.exists)
        XCTAssertEqual(activeTranslation.label, "Nếu một người chỉ đọc báo cáo, hãy cấp quyền đọc, không cấp quyền quản trị.")
        XCTAssertGreaterThan(app.frame.height, app.frame.width)
        XCTAssertLessThanOrEqual(activeTranslation.frame.maxY, scroll.frame.minY + 2,
                                  "Portrait captions must sit above the full-width transcript")
        XCTAssertTrue(reviewButtonIsReachable(app))
        // Reuse the original portrait screenshot, avoiding another screenshot-service
        // request. Measure the actual Vietnamese glyph colors in its AX frame.
        let portraitScreenshot = XCUIScreen.main.screenshot()
        let ratio = try captionContrast(portraitScreenshot, element: activeTranslation, app: app)
        print("NATIVE_STARTER_VI_CONTRAST ratio=\(ratio)")
        XCTAssertGreaterThanOrEqual(ratio, 4.5, "Normal-size Vietnamese caption must be readable in both appearances")
        let lessonAttachment = XCTAttachment(screenshot: portraitScreenshot)
        lessonAttachment.name = "Original offline starter bilingual lesson"
        lessonAttachment.lifetime = .keepAlways
        add(lessonAttachment)
        XCTAssertTrue(boundedReveal(maxSwipes: 3, isHittable: { detail.isHittable }) { scroll.swipeUp() })
        detail.tap()
        let words = app.buttons["cue-word-open"]
        revealDetail(words, in: app)
        words.tap()
        XCTAssertTrue(study.isHittable, "Paused study remains reachable after scrolling to the word panel")
        XCTAssertTrue(repeatButton.isHittable, "Repeat remains reachable after scrolling to the word panel")
        let word = app.buttons["cue-word-someone"]
        revealDetail(word, in: app, fullyVisible: true)
        XCTAssertTrue(word.waitForExistence(timeout: 5))
        XCTAssertGreaterThanOrEqual(word.frame.width, 44)
        XCTAssertGreaterThanOrEqual(word.frame.height, 44)
        XCTAssertTrue(app.scrollViews["detail-scroll"].frame.insetBy(dx: -1, dy: -1).contains(word.frame),
                      "Word choice must be inside the vertical sheet viewport")
        XCTAssertTrue(study.isHittable && repeatButton.isHittable, "Playback actions remain reachable with word choices visible")
        word.tap()
        let save = app.buttons["cue-word-save"]
        revealDetail(save, in: app)
        XCTAssertTrue(save.waitForExistence(timeout: 5))
        save.tap()
        XCTAssertEqual(save.label, "Cập nhật từ")
        app.terminate()
        app.launch()
        let library = app.buttons["Thư viện"]
        XCTAssertTrue(library.waitForExistence(timeout: 15))
        library.tap()
        let starter = app.buttons["Least privilege / Đặc quyền tối thiểu"]
        XCTAssertTrue(starter.waitForExistence(timeout: 5))
        XCTAssertEqual(app.buttons.matching(identifier: "Least privilege / Đặc quyền tối thiểu").count, 1)
        starter.tap()
        let review = app.buttons["open-review"]
        XCTAssertTrue(review.waitForExistence(timeout: 5))
        review.tap()
        XCTAssertTrue(app.staticTexts["review-word-someone"].waitForExistence(timeout: 5))
        let attachment = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        attachment.name = "Original offline starter word review"
        attachment.lifetime = .keepAlways
        add(attachment)
        app.buttons["Đóng"].tap()
        // A tap returning does not prove modal dismissal. Establish the
        // ordinary portrait learning surface before issuing the rotation.
        let reviewWord = app.staticTexts["review-word-someone"]
        let reviewDismissed = XCTNSPredicateExpectation(predicate: NSPredicate { _, _ in
            !reviewWord.exists && self.reviewButtonIsReachable(app)
        }, object: nil)
        XCTAssertEqual(XCTWaiter.wait(for: [reviewDismissed], timeout: 35), .completed,
                       "Review must dismiss and return to the portrait lesson. UI: " + app.debugDescription)
        XCUIDevice.shared.orientation = .landscapeLeft
        // Separate actual window rotation from toolbar accessibility. The
        // combined 12-second check hid which condition failed on a loaded iPad.
        let rotated = XCTNSPredicateExpectation(predicate: NSPredicate { _, _ in
            let frame = app.frame
            return frame.width > frame.height
        }, object: nil)
        let rotationResult = XCTWaiter.wait(for: [rotated], timeout: 45)
        XCTAssertEqual(rotationResult, .completed,
                       "The app window must actually rotate. Frame: \(app.frame). UI: " + app.debugDescription)
        let landscapeReady = XCTNSPredicateExpectation(predicate: NSPredicate { _, _ in
            self.reviewButtonIsReachable(app)
        }, object: nil)
        let toolbarResult = XCTWaiter.wait(for: [landscapeReady], timeout: 35)
        if toolbarResult != .completed {
            print("NATIVE_STARTER_LANDSCAPE_TOOLBAR window=\(app.frame) exists=\(review.exists)")
            if review.exists { print("NATIVE_STARTER_LANDSCAPE_TOOLBAR frame=\(review.frame) hittable=\(review.isHittable)") }
        }
        XCTAssertEqual(toolbarResult, .completed,
                       "Review must remain reachable in landscape without scrolling. UI: " + app.debugDescription)
        XCTAssertTrue(scroll.waitForExistence(timeout: 8))
        XCTAssertTrue(boundedReveal(maxSwipes: 4, isHittable: { seek.exists && seek.isHittable }) { scroll.swipeUp() }, "Second starter caption must be reachable after rotation")
        XCTAssertTrue(detail.waitForExistence(timeout: 5))
        XCTAssertTrue(detail.isHittable)
        XCTAssertTrue(app.frame.insetBy(dx: -1, dy: -1).contains(detail.frame),
                      "The transcript detail control must fit within the rotated app frame")
        detail.tap()
        XCTAssertTrue(study.waitForExistence(timeout: 5))
        XCTAssertTrue(study.isHittable, "Paused study must be immediately reachable without scrolling the sheet")
        study.tap()
        let landscapeCaption = XCTNSPredicateExpectation(predicate: NSPredicate(format: "label == %@", "If someone only reads reports, give them read access, not admin access."), object: active)
        XCTAssertEqual(XCTWaiter.wait(for: [landscapeCaption], timeout: 8), .completed)
        XCTAssertEqual(activeTranslation.label, "Nếu một người chỉ đọc báo cáo, hãy cấp quyền đọc, không cấp quyền quản trị.")
        XCTAssertTrue(reviewButtonIsReachable(app))
        if app.frame.width >= 1000 {
            XCTAssertLessThan(active.frame.midX, scroll.frame.midX,
                              "Wide tablet landscape must retain side-by-side study")
        }
        let landscape = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        landscape.name = "Original offline starter landscape"
        landscape.lifetime = .keepAlways
        add(landscape)
        print("NATIVE_OFFLINE_STARTER_UI fresh start, bilingual caption portrait and landscape, loop, word review and one library row")
    }

    // The original offline starter's paused portrait caption is plain text on
    // a solid app background. Sample its accessibility frame in the unmodified
    // screen screenshot, not an assumed pixel coordinate or a rendered mock.
    @MainActor
    private func captionContrast(_ screenshot: XCUIScreenshot, element: XCUIElement, app: XCUIApplication) throws -> Double {
        let image = try XCTUnwrap(screenshot.image.cgImage)
        let frame = app.frame
        let label = element.frame
        XCTAssertTrue(frame.contains(label))
        XCTAssertGreaterThan(image.height, image.width, "Expected portrait screenshot")
        let sx = CGFloat(image.width) / frame.width
        let sy = CGFloat(image.height) / frame.height
        let rect = CGRect(x: (label.minX - frame.minX) * sx, y: (label.minY - frame.minY) * sy,
                          width: label.width * sx, height: label.height * sy).integral
        let crop = try XCTUnwrap(image.cropping(to: rect))
        let width = crop.width
        let height = crop.height
        var pixels = [UInt8](repeating: 0, count: width * height * 4)
        let colorSpace = try XCTUnwrap(CGColorSpace(name: CGColorSpace.sRGB))
        try pixels.withUnsafeMutableBytes { (bytes: UnsafeMutableRawBufferPointer) in
            let context = try XCTUnwrap(CGContext(data: bytes.baseAddress, width: width, height: height,
                bitsPerComponent: 8, bytesPerRow: width * 4, space: colorSpace,
                bitmapInfo: CGBitmapInfo.byteOrder32Big.rawValue | CGImageAlphaInfo.premultipliedLast.rawValue))
            context.draw(crop, in: CGRect(x: 0, y: 0, width: CGFloat(width), height: CGFloat(height)))
        }
        var counts: [Int: Int] = [:]
        for i in stride(from: 0, to: pixels.count, by: 4) {
            let rgb = Int(pixels[i]) << 16 | Int(pixels[i + 1]) << 8 | Int(pixels[i + 2])
            counts[rgb, default: 0] += 1
        }
        let ranked = counts.sorted { $0.value > $1.value }
        let bg = try XCTUnwrap(ranked.first)
        let fg = try XCTUnwrap(ranked.dropFirst().first)
        // Ignore empty/clipped labels rather than returning a misleading ratio.
        XCTAssertGreaterThan(bg.value, width * height / 2)
        XCTAssertGreaterThan(fg.value, width * height / 100)
        func luminance(_ rgb: Int) -> Double {
            func linear(_ value: Int) -> Double {
                let x = Double(value) / 255
                return x <= 0.04045 ? x / 12.92 : pow((x + 0.055) / 1.055, 2.4)
            }
            return 0.2126 * linear((rgb >> 16) & 255) + 0.7152 * linear((rgb >> 8) & 255) + 0.0722 * linear(rgb & 255)
        }
        let l1 = luminance(bg.key), l2 = luminance(fg.key)
        return (max(l1, l2) + 0.05) / (min(l1, l2) + 0.05)
    }

    private func reviewButtonIsReachable(_ app: XCUIApplication) -> Bool {
        let button = app.buttons["open-review"]
        return button.exists && button.isHittable && app.frame.insetBy(dx: -1, dy: -1).contains(button.frame)
    }
}

final class SpeechConsentUITests: XCTestCase {
    @MainActor
    func testOriginalClipThroughExplicitSpeechConsent() throws {
        continueAfterFailure = false
        let app = XCUIApplication()
        let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        XCUIDevice.shared.orientation = .portrait
        app.launchArguments = ["--lf-ui-asr-original", "--lf-ui-diagnostics"]
        app.launch()
        let scroll = app.scrollViews["local-import-scroll"]
        XCTAssertTrue(scroll.waitForExistence(timeout: 15), "Expected fresh local-import page")
        let selected = app.staticTexts["selected-local-media"]
        _ = boundedReveal(maxSwipes: 5, isHittable: { selected.isHittable }) { scroll.swipeUp() }
        XCTAssertTrue(selected.exists, "Debug original media was not staged. UI: " + app.debugDescription)
        XCTAssertEqual(selected.label, "Original clip recognition test")
        let generate = app.buttons["generate-local-english"]
        XCTAssertTrue(boundedReveal(maxSwipes: 5, isHittable: { generate.isHittable }) { scroll.swipeUp() }, "Original clip draft must expose actual recognition button")
        let open = app.buttons["open-imported-lesson"]
        XCTAssertFalse(open.isEnabled, "No prepared English captions may be attached to the probe")
        generate.tap()
        // Use the normal system consent dialog only. Never modify TCC or
        // preauthorize a real user's device; CI operates a disposable simulator.
        let permission = springboard.alerts.firstMatch
        let error = app.alerts["LinguaFlow"]
        // Media inspection and Speech capability discovery happen BEFORE the
        // system prompt. On the previous iPhone run authorization itself only
        // began 34 seconds after tapping Generate. Keep observing consent
        // throughout the bounded attempt, not just the first 20 seconds.
        let deadline = Date().addingTimeInterval(240)
        var acceptedConsent = false
        while Date() < deadline {
            if !acceptedConsent && permission.exists {
                let prompt = permission.label + " " + permission.staticTexts.allElementsBoundByIndex.map(\.label).joined(separator: " ")
                let normalized = prompt.lowercased()
                XCTAssertTrue(normalized.contains("speech") || normalized.contains("giọng nói") || normalized.contains("nhận dạng"), prompt)
                let allow = permission.buttons.matching(NSPredicate(format: "label == %@ OR label == %@ OR label == %@", "Allow", "OK", "Cho phép")).firstMatch
                XCTAssertTrue(allow.exists, "Speech authorization prompt has no identified consent action")
                allow.tap()
                acceptedConsent = true
                print("NATIVE_ASR_UI_CONSENT accepted normal system prompt")
            }
            if error.exists || open.isEnabled { break }
            // Avoid tight AX polling; the application runs independently.
            RunLoop.current.run(until: Date().addingTimeInterval(5))
        }
        if !acceptedConsent { print("NATIVE_ASR_UI_CONSENT no system prompt observed") }
        if error.exists {
            let message = error.staticTexts.allElementsBoundByIndex.map(\.label).joined(separator: " ")
            print("NATIVE_ASR_UI_NOT_VERIFIED", message)
            XCTAssertTrue(message.contains("SRT/VTT"), "Recognition error must give a Vietnamese recovery path")
            XCTAssertFalse(message.contains("kAFAssistantErrorDomain"), "Do not expose provider internals to learners")
            error.buttons["OK"].tap()
            XCTAssertTrue(generate.exists)
            XCTAssertTrue(generate.isEnabled, "Recognition failure must release the import lock")
            XCTAssertFalse(open.isEnabled, "Failed ASR must not fabricate a lesson")
            let manual = app.buttons["choose-local-english"]
            XCTAssertTrue(manual.exists)
            XCTAssertTrue(manual.isEnabled, "Learner must be able to recover via manual captions")
            return
        }
        XCTAssertTrue(open.isEnabled, "Speech result or explicit error required")
        XCTAssertTrue(boundedReveal(maxSwipes: 5, isHittable: { open.isHittable }) { scroll.swipeUp() })
        open.tap()
        let provenance = app.staticTexts["asr-source-label"]
        XCTAssertTrue(provenance.waitForExistence(timeout: 20))
        let detail = app.buttons["detail-cue-0"]
        let transcript = app.scrollViews["lesson-transcript"]
        XCTAssertTrue(boundedReveal(maxSwipes: 6, isHittable: { detail.isHittable }) { transcript.swipeUp() })
        detail.tap()
        let actual = app.staticTexts["detail-source"].label
        print("NATIVE_ASR_UI_ACTUAL first cue", actual)
        XCTAssertFalse(actual.isEmpty)
        XCTAssertFalse(app.staticTexts["detail-translation"].exists, "No Vietnamese translation was generated")
        let study = app.buttons["detail-study"]
        XCTAssertTrue(study.isHittable)
        study.tap()
        let active = app.staticTexts["active-caption"]
        let expectation = XCTNSPredicateExpectation(predicate: NSPredicate(format: "label == %@", actual), object: active)
        XCTAssertEqual(XCTWaiter.wait(for: [expectation], timeout: 10), .completed)
        app.terminate()
        app.launchArguments = []
        app.launch()
        XCTAssertTrue(provenance.waitForExistence(timeout: 15))
        let restored = XCTNSPredicateExpectation(predicate: NSPredicate(format: "label == %@", actual), object: active)
        XCTAssertEqual(XCTWaiter.wait(for: [restored], timeout: 10), .completed)
        print("NATIVE_ASR_UI_LEARNING_FLOW source-only actual caption and reload")
    }
}


final class FilesImportUITests: XCTestCase {
    // Only source files were placed in a separate disposable fixture host Documents
    // folder; no lesson exists. All imports must go through the system picker.
    @MainActor
    func testActualFilesImportRejectsOversizeAndRestoresBilingualLesson() throws {
        continueAfterFailure = false
        let app = XCUIApplication()
        XCUIDevice.shared.orientation = .portrait
        app.launchArguments.append("--lf-ui-diagnostics")
        app.launch()
        let scroll = app.scrollViews["local-import-scroll"]
        XCTAssertTrue(scroll.waitForExistence(timeout: 20),
                      "Fresh Files import screen not ready; picker has not been opened. App state: \(app.state.rawValue). UI: " + app.debugDescription)
        let media = app.buttons["choose-local-media"]
        let english = app.buttons["choose-local-english"]
        let vietnamese = app.buttons["choose-local-vietnamese"]
        let open = app.buttons["open-imported-lesson"]
        XCTAssertFalse(english.isEnabled, "Choose media first")
        XCTAssertFalse(vietnamese.isEnabled, "Choose English captions first")
        reveal(media, in: scroll)
        XCTAssertGreaterThanOrEqual(media.frame.height, 44, "Media import touch target")
        media.tap()
        // The old split presentation state could leave an empty cover.
        // Prove the actual system picker is presented before navigating Files.
        XCTAssertTrue(app.buttons["Cancel"].firstMatch.waitForExistence(timeout: 30),
                      "System Files picker must open after a single media tap. UI: " + app.debugDescription)
        print("NATIVE_FILES_PICKER_PRESENTED")
        chooseFile("LF-import-audio", in: app)
        let selected = app.staticTexts["selected-local-media"]
        XCTAssertTrue(selected.waitForExistence(timeout: 20),
                      "Picker selection did not produce media label. UI: " + app.debugDescription)
        XCTAssertEqual(selected.label, "LF-import-audio")
        print("NATIVE_FILES_MEDIA_LABEL confirmed after actual picker selection")
        // Cancel a real second picker without destroying the selected draft.
        reveal(media, in: scroll)
        media.tap()
        let cancel = app.buttons["Cancel"].firstMatch
        XCTAssertTrue(cancel.waitForExistence(timeout: 30), "Files cancellation must be available")
        cancel.tap()
        let dismissal = XCTNSPredicateExpectation(predicate: NSPredicate(format: "exists == false"), object: cancel)
        XCTAssertEqual(XCTWaiter.wait(for: [dismissal], timeout: 90), .completed)
        XCTAssertEqual(selected.label, "LF-import-audio")
        XCTAssertTrue(english.isEnabled, "Cancel must preserve the previous media draft")
        print("NATIVE_FILES_CANCEL_PRESERVED_DRAFT")
        reveal(english, in: scroll)
        XCTAssertTrue(english.isEnabled)
        XCTAssertGreaterThanOrEqual(english.frame.height, 44, "English import touch target")
        english.tap()
        chooseFile("LF-import-oversized", in: app)
        let error = app.staticTexts["document-import-error"]
        XCTAssertTrue(error.waitForExistence(timeout: 30), "Rejected document must leave a visible recovery message after the Files cover closes. UI: " + app.debugDescription)
        XCTAssertTrue(error.label.contains("Tệp phụ đề quá lớn"))
        let dismiss = app.buttons["dismiss-document-import-error"]
        XCTAssertTrue(dismiss.isHittable)
        dismiss.tap()
        XCTAssertFalse(error.exists)
        XCTAssertFalse(open.isEnabled, "Oversized caption must not create an English draft")
        XCTAssertEqual(selected.label, "LF-import-audio")
        // Independent normal text recovery after a failed Files selection.
        // A valid pasted draft enables study; rejecting a mistimed VI draft
        // must leave English and media intact before retrying actual Files.
        let pasteEN = app.buttons["paste-local-english"]
        reveal(pasteEN, in: scroll)
        pasteEN.tap()
        let pasteText = app.textViews["local-caption-paste-text"]
        let pasteSave = app.buttons["local-caption-paste-save"]
        XCTAssertTrue(pasteText.waitForExistence(timeout: 15))
        pasteText.tap()
        pasteText.typeText("1\n00:00:00,000 --> 00:00:01,000\nA separate draft.")
        pasteSave.tap()
        let pasteDismissed = XCTNSPredicateExpectation(predicate: NSPredicate(format: "exists == false"), object: pasteText)
        XCTAssertEqual(XCTWaiter.wait(for: [pasteDismissed], timeout: 20), .completed)
        XCTAssertTrue(open.waitForExistence(timeout: 15))
        XCTAssertTrue(open.isEnabled)
        XCTAssertTrue(vietnamese.isEnabled)
        let pasteVI = app.buttons["paste-local-vietnamese"]
        reveal(pasteVI, in: scroll)
        pasteVI.tap()
        XCTAssertTrue(pasteText.waitForExistence(timeout: 15))
        pasteText.tap()
        pasteText.typeText("1\n00:00:02,000 --> 00:00:03,000\nBan dich lech moc.")
        pasteSave.tap()
        XCTAssertTrue(app.staticTexts["local-caption-paste-error"].waitForExistence(timeout: 15))
        app.buttons["Hủy"].tap()
        XCTAssertTrue(open.isEnabled)
        XCTAssertEqual(vietnamese.label, "3. Thêm phụ đề Việt (không bắt buộc)")
        XCTAssertEqual(selected.label, "LF-import-audio")
        print("NATIVE_LOCAL_PASTE_RECOVERY valid English, misaligned Vietnamese rejected, draft preserved")
        reveal(english, in: scroll)
        english.tap()
        chooseFile("LF-import-English", in: app)
        // Existence alone is insufficient: these controls exist before import.
        let selectedEN = XCTNSPredicateExpectation(predicate: NSPredicate(format: "label == %@", "✓ Phụ đề Anh"), object: english)
        XCTAssertEqual(XCTWaiter.wait(for: [selectedEN], timeout: 30), .completed)
        XCTAssertTrue(open.isEnabled, "A successful English import must enable opening the lesson")
        XCTAssertTrue(vietnamese.isEnabled, "A successful English import must enable adding Vietnamese")
        print("NATIVE_FILES_ENGLISH_LABEL confirmed after actual picker selection")
        reveal(vietnamese, in: scroll)
        XCTAssertGreaterThanOrEqual(vietnamese.frame.height, 44, "Vietnamese import touch target")
        vietnamese.tap()
        chooseFile("LF-import-Vietnamese", in: app)
        let selectedVI = XCTNSPredicateExpectation(predicate: NSPredicate(format: "label == %@", "✓ Phụ đề Việt"), object: vietnamese)
        XCTAssertEqual(XCTWaiter.wait(for: [selectedVI], timeout: 30), .completed)
        print("NATIVE_FILES_VIETNAMESE_LABEL confirmed after actual picker selection")
        reveal(open, in: scroll)
        open.tap()
        let transcript = app.scrollViews["lesson-transcript"]
        // Metadata has its own 45s deadline. Wait for a genuine lesson or a
        // visible failure, not an arbitrary screenshot or picker dismissal.
        let outcome = XCTNSPredicateExpectation(predicate: NSPredicate { _, _ in
            transcript.exists || app.alerts.firstMatch.exists
        }, object: nil)
        XCTAssertEqual(XCTWaiter.wait(for: [outcome], timeout: 65), .completed, app.debugDescription)
        XCTAssertTrue(transcript.exists, app.debugDescription)
        guard transcript.exists else { return }
        let detail = app.buttons["detail-cue-1"]
        reveal(detail, in: transcript)
        detail.tap()
        XCTAssertEqual(app.staticTexts["detail-source"].label, "The cable is exactly two meters long. Before you connect the sensor, check both ends for damage, leave room beside the wall, and make sure the power is off.")
        XCTAssertEqual(app.staticTexts["detail-translation"].label, "Sợi cáp dài đúng hai mét. Trước khi nối cảm biến, hãy kiểm tra xem hai đầu có hư hỏng không, chừa khoảng trống cạnh tường và bảo đảm nguồn điện đã tắt.")
        let save = app.buttons["detail-save"]
        readyDetailAction(save, in: app)
        save.tap()
        let study = app.buttons["detail-study"]
        XCTAssertTrue(study.isHittable)
        study.tap()
        let active = app.staticTexts["active-caption"]
        let caption = XCTNSPredicateExpectation(predicate: NSPredicate(format: "label == %@", "The cable is exactly two meters long. Before you connect the sensor, check both ends for damage, leave room beside the wall, and make sure the power is off."), object: active)
        XCTAssertEqual(XCTWaiter.wait(for: [caption], timeout: 15), .completed)
        XCTAssertEqual(app.staticTexts["active-translation"].label, "Sợi cáp dài đúng hai mét. Trước khi nối cảm biến, hãy kiểm tra xem hai đầu có hư hỏng không, chừa khoảng trống cạnh tường và bảo đảm nguồn điện đã tắt.")
        app.terminate()
        app.launch()
        let review = app.buttons["open-review"]
        XCTAssertTrue(review.waitForExistence(timeout: 20))
        review.tap()
        XCTAssertTrue(app.staticTexts["review-source-1"].waitForExistence(timeout: 10))
        print("NATIVE_FILES_IMPORT actual picker, bounded invalid retry, authored EN-VI, seek, save and relaunch")
    }

    @MainActor
    private func reveal(_ item: XCUIElement, in scroll: XCUIElement,
                        file: StaticString = #filePath, line: UInt = #line) {
        let reached = boundedReveal(maxSwipes: 6, isHittable: { item.isHittable }) {
            if item.exists && item.frame.midY < scroll.frame.midY { scroll.swipeDown() }
            else { scroll.swipeUp() }
        }
        XCTAssertTrue(reached, "Expected reachable import control", file: file, line: line)
    }

    @MainActor
    private func chooseFile(_ stem: String, in app: XCUIApplication,
                            file: StaticString = #filePath, line: UInt = #line) {
        // The picker may remember the last folder; otherwise navigate the
        // English-language simulator's local Files location. No direct import hook.
        let target = NSPredicate(format: "label BEGINSWITH %@", stem)
        // Use typed, stable identifiers from the actual picker hierarchy.
        // An allElementsBoundByIndex query mixed static text and cells and
        // repeatedly re-resolved disappearing index 2; the visible sidebar
        // cell was never tapped on iPad even after 180 seconds.
        let document = app.cells.matching(target).firstMatch
        let folder = app.cells.matching(NSPredicate(format: "identifier == %@ OR label BEGINSWITH %@", "LinguaFlow Test Files, Container", "LinguaFlow Test Files")).firstMatch
        let local = app.cells.matching(NSPredicate(format: "identifier == %@ OR identifier == %@",
            "DOC.sidebar.item.On My iPad", "DOC.sidebar.item.On My iPhone")).firstMatch
        let browse = app.buttons["Browse"]
        var tappedBrowse = false
        var tappedLocation = false
        var tappedFolder = false
        var backedOutOfEmptyFolder = false
        let localBack = app.buttons.matching(NSPredicate(format: "identifier == %@ AND (label == %@ OR label == %@)",
            "BackButton", "On My iPhone", "On My iPad")).firstMatch
        var deadline = Date().addingTimeInterval(180)
        func reachable(_ item: XCUIElement) -> Bool {
            item.exists && item.isHittable
        }
        while Date() < deadline {
            if reachable(document) {
                XCTAssertTrue(document.isEnabled, "Authored file must be enabled in the picker", file: file, line: line)
                let documentType = document.elementType
                // The cell's default hit point is not necessarily its file icon.
                // In CI the iPad view-menu tap never opened the menu, and the
                // iPhone List Mode cell tap still did not reach the picker delegate.
                // Target the real visible icon within the enabled file cell, using
                // its observed geometry rather than a fixed coordinate or a
                // direct importer hook. Works in either Files display mode.
                let icon = document.images.firstMatch
                XCTAssertTrue(icon.exists, "Expected the real Files document icon. UI: " + app.debugDescription, file: file, line: line)
                let cellFrame = document.frame
                let iconFrame = icon.frame
                XCTAssertTrue(cellFrame.width > 0 && cellFrame.height > 0 &&
                              iconFrame.width > 0 && iconFrame.height > 0 &&
                              cellFrame.contains(iconFrame),
                              "Document icon must lie inside the enabled file cell", file: file, line: line)
                // 52398684534 iPad failure image confirms the WAV icon is
                // actually visible and eligible while SRTs are dimmed. Its
                // remote accessibility cell coordinate tap did not select it.
                // Anchor the same observed on-screen point to the app frame
                // instead of the remote Files cell; no synthetic URL callback.
                let appFrame = app.frame
                XCTAssertTrue(appFrame.width > 0 && appFrame.height > 0 &&
                              appFrame.contains(iconFrame),
                              "Visible picker icon must be within the app screen", file: file, line: line)
                let offset = CGVector(dx: (iconFrame.midX - appFrame.minX) / appFrame.width,
                                      dy: (iconFrame.midY - appFrame.minY) / appFrame.height)
                let fileView = app.collectionViews["File View"]
                print("NATIVE_FILES_PICKER_SCREEN_TARGET \(stem) mode=\(fileView.value ?? "unknown") app=\(appFrame) cell=\(cellFrame) icon=\(iconFrame) offset=\(offset)")
                app.coordinate(withNormalizedOffset: offset).tap()
                print("NATIVE_FILES_PICKER_CELL " + stem)
                print("NATIVE_FILES_PICKER_TAPPED " + stem)
                let pickerTarget = NSCompoundPredicate(andPredicateWithSubpredicates: [
                    target, NSPredicate(format: "identifier != %@", "selected-local-media")
                ])
                // On iPhone CI 51896492789 the English picker callback arrived
                // 33 seconds after the tap returned, during the failing assertion's
                // hierarchy dump. The disappearing sheet still exposed stale cells.
                // Allow a bounded transition and space out AX snapshots. If
                // the system picker remains visibly open with the same enabled
                // cell, try the other normal user gesture once. Do not extend
                // the 90-second budget, manually dismiss, or inject a URL.
                // 53032851983 iPad: the WAV selected, but the SRT icon stayed
                // visible/enabled and no delegate arrived. This retry is
                // separately recorded; it does not prove first-tap reliability.
                let pickedAt = ProcessInfo.processInfo.systemUptime
                let dismissDeadline = pickedAt + 90
                let pickerCell = app.descendants(matching: documentType).matching(pickerTarget).firstMatch
                var retriedSelection = false
                RunLoop.current.run(until: Date().addingTimeInterval(5))
                while ProcessInfo.processInfo.systemUptime < dismissDeadline {
                    if !pickerCell.exists {
                        print("NATIVE_FILES_PICKER_DISMISSED \(stem) seconds=\(ProcessInfo.processInfo.systemUptime - pickedAt) retried=\(retriedSelection)")
                        return
                    }
                    if !retriedSelection && ProcessInfo.processInfo.systemUptime >= pickedAt + 45 {
                        // A late delegate may be dismissing the picker: require
                        // the live picker Cancel control, a matching enabled
                        // cell and its visible icon before considering another
                        // real tap. The app's selected-media label never matches.
                        let cancel = app.buttons["Cancel"].firstMatch
                        if reachable(cancel) && reachable(pickerCell) && pickerCell.isEnabled &&
                            pickerCell.images.firstMatch.exists {
                            retriedSelection = true
                            // 53100352751 iPhone: both the icon tap and remote
                            // cell tap left the enabled oversized SRT visible.
                            // Try the actual filename label in the live cell,
                            // using its observed geometry instead of the remote
                            // accessibility cell's default activation point.
                            let filename = pickerCell.staticTexts.matching(target).firstMatch
                            let liveCellFrame = pickerCell.frame
                            let liveAppFrame = app.frame
                            if reachable(filename) {
                                let filenameFrame = filename.frame
                                if filenameFrame.width > 0 && filenameFrame.height > 0 &&
                                    liveCellFrame.contains(filenameFrame) &&
                                    liveAppFrame.width > 0 && liveAppFrame.height > 0 &&
                                    liveAppFrame.contains(filenameFrame) {
                                    let labelOffset = CGVector(
                                        dx: (filenameFrame.midX - liveAppFrame.minX) / liveAppFrame.width,
                                        dy: (filenameFrame.midY - liveAppFrame.minY) / liveAppFrame.height)
                                    print("NATIVE_FILES_PICKER_RETRY_VISIBLE_FILENAME \(stem) frame=\(filenameFrame) offset=\(labelOffset)")
                                    app.coordinate(withNormalizedOffset: labelOffset).tap()
                                } else {
                                    print("NATIVE_FILES_PICKER_RETRY_VISIBLE_CELL \(stem) filename-outside-cell")
                                    pickerCell.tap()
                                }
                            } else {
                                print("NATIVE_FILES_PICKER_RETRY_VISIBLE_CELL \(stem) filename-unreachable")
                                pickerCell.tap()
                            }
                        }
                    }
                    RunLoop.current.run(until: Date().addingTimeInterval(3))
                }
                // Both iPhone and iPad failed after the same icon-coordinate tap
                // on 52346851154 attempt 2. Preserve visual evidence of the real
                // system picker before the failure hierarchy query changes it.
                let screenshot = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
                screenshot.name = "Files-picker-still-present-" + stem
                screenshot.lifetime = .keepAlways
                add(screenshot)
                print("NATIVE_FILES_PICKER_STILL_PRESENT \(stem) enabled=\(pickerCell.isEnabled) hittable=\(pickerCell.isHittable) frame=\(pickerCell.frame)")
                XCTFail("Picker did not dismiss after selection within 90 seconds. UI: " + app.debugDescription,
                        file: file, line: line)
                return
            }
            if !tappedFolder && reachable(folder) {
                folder.tap(); tappedFolder = true
                print("NATIVE_FILES_PICKER_FOLDER")
                deadline = Date().addingTimeInterval(180)
            } else if !backedOutOfEmptyFolder && app.staticTexts["Folder is Empty"].exists && reachable(localBack) {
                // Files can restore the app's own empty folder instead of the fixture host.
                localBack.tap(); backedOutOfEmptyFolder = true
                print("NATIVE_FILES_PICKER_BACK_FROM_EMPTY_FOLDER")
                deadline = Date().addingTimeInterval(180)
            } else if !tappedLocation && reachable(local) {
                local.tap(); tappedLocation = true
                print("NATIVE_FILES_PICKER_LOCATION")
                deadline = Date().addingTimeInterval(180)
            } else if !tappedBrowse && reachable(browse) {
                browse.tap(); tappedBrowse = true
                print("NATIVE_FILES_PICKER_BROWSE")
                deadline = Date().addingTimeInterval(180)
            } else {
                RunLoop.current.run(until: Date().addingTimeInterval(2))
            }
        }
        XCTFail("Could not select actual Files document " + stem + ". UI: " + app.debugDescription, file: file, line: line)
    }
}
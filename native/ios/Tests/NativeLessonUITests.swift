import XCTest

final class NativeLessonUITests: XCTestCase {
    // CI seeds an authored speech lesson in a fresh simulator's own app sandbox.
    // This is a real native UI regression of reopen, seek, sheet, save, repeat and review.
    // It does not test the Files picker or claim machine-translation accuracy.
    @MainActor
    func testNativeTouchStudyAndReopen() throws {
        continueAfterFailure = false
        let app = XCUIApplication()
        XCUIDevice.shared.orientation = .portrait
        app.launch()
        let information = app.buttons["open-information"]
        XCTAssertTrue(information.waitForExistence(timeout: 15))
        information.tap()
        XCTAssertTrue(app.navigationBars["Quyền riêng tư"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.staticTexts.containing(NSPredicate(format: "label CONTAINS %@", "Không cần tài khoản.")).firstMatch.waitForExistence(timeout: 5))
        app.buttons["Đóng"].tap()
        let seek = app.buttons["seek-cue-1"]
        XCTAssertTrue(seek.waitForExistence(timeout: 15))
        if !seek.isHittable { app.swipeUp() }
        XCTAssertTrue(seek.isHittable)
        seek.tap()
        let active = app.staticTexts["active-caption"]
        let expectation = XCTNSPredicateExpectation(predicate: NSPredicate(format: "label == %@", "The cable is exactly two meters long."), object: active)
        XCTAssertEqual(XCTWaiter.wait(for: [expectation], timeout: 8), .completed)
        let detail = app.buttons["detail-cue-1"]
        XCTAssertTrue(detail.waitForExistence(timeout: 5))
        detail.tap()
        XCTAssertEqual(app.staticTexts["detail-source"].label, "The cable is exactly two meters long.")
        XCTAssertEqual(app.staticTexts["detail-translation"].label, "Sợi cáp dài đúng hai mét.")
        let save = app.buttons["detail-save"]
        XCTAssertTrue(save.waitForExistence(timeout: 5))
        XCTAssertEqual(save.label, "Lưu câu")
        save.tap()
        XCTAssertEqual(save.label, "Bỏ lưu câu")
        let repeatButton = app.buttons["detail-repeat"]
        if !repeatButton.isHittable { app.swipeUp() }
        repeatButton.tap()
        let stop = app.buttons["stop-repeat"]
        XCTAssertTrue(stop.waitForExistence(timeout: 5))
        stop.tap()
        let reopen = app.buttons["open-review"]
        XCTAssertTrue(reopen.waitForExistence(timeout: 5))
        reopen.tap()
        XCTAssertTrue(app.staticTexts["review-source-1"].waitForExistence(timeout: 5))
        let screenshot = XCTAttachment(screenshot: app.screenshot())
        screenshot.name = "Native review - portrait"
        screenshot.lifetime = .keepAlways
        add(screenshot)
        app.terminate()
        app.launch()
        XCTAssertTrue(app.buttons["open-review"].waitForExistence(timeout: 15))
        app.buttons["open-review"].tap()
        XCTAssertTrue(app.staticTexts["review-source-1"].waitForExistence(timeout: 5))
        app.buttons["Đóng"].tap()
        XCUIDevice.shared.orientation = .landscapeLeft
        XCTAssertTrue(app.buttons["detail-cue-1"].waitForExistence(timeout: 8))
        let landscape = XCTAttachment(screenshot: app.screenshot())
        landscape.name = "Native lesson - landscape"
        landscape.lifetime = .keepAlways
        add(landscape)
        print("NATIVE_TOUCH_FLOW saved cue survives relaunch, portrait and landscape buttons present")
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
        let alert = app.alerts.firstMatch
        XCTAssertTrue(alert.waitForExistence(timeout: 5))
        XCTAssertTrue(alert.staticTexts.containing(NSPredicate(format: "label CONTAINS %@", "chưa nhập cả playlist")).firstMatch.exists)
        alert.buttons["OK"].tap()
        // Official IFrame API documentation example; no captions fabricated.
        input.tap()
        let old = input.value as? String ?? ""
        input.typeText(String(repeating: XCUIKeyboardKey.delete.rawValue, count: old.count))
        input.typeText("https://youtu.be/M7lc1UVf-VE")
        app.buttons["youtube-open-link"].tap()
        let captionButton = app.buttons["youtube-add-english"]
        XCTAssertTrue(captionButton.waitForExistence(timeout: 15))
        app.terminate()
        app.launch()
        if library.waitForExistence(timeout: 5) { library.tap() }
        XCTAssertTrue(link.waitForExistence(timeout: 10))
        link.tap()
        let saved = app.buttons["youtube-reopen-M7lc1UVf-VE"]
        XCTAssertTrue(saved.waitForExistence(timeout: 10))
        saved.tap()
        XCTAssertTrue(captionButton.waitForExistence(timeout: 15))
        print("NATIVE_YOUTUBE_LINK_FLOW playlist rejected; lesson reopened source-empty; live playback not asserted")
    }

    @MainActor
    func testTranslationCorrectionAndReviewAfterRelaunch() throws {
        continueAfterFailure = false
        let app = XCUIApplication()
        XCUIDevice.shared.orientation = .portrait
        app.launch()
        let detail = app.buttons["detail-cue-1"]
        XCTAssertTrue(detail.waitForExistence(timeout: 15))
        if !detail.isHittable { app.swipeUp() }
        detail.tap()
        let editor = app.buttons["cue-translation-edit"]
        XCTAssertTrue(editor.waitForExistence(timeout: 5))
        if !editor.isHittable { app.swipeUp() }
        editor.tap()
        let field = app.descendants(matching: .any)["cue-translation-input"].firstMatch
        XCTAssertTrue(field.waitForExistence(timeout: 5))
        field.tap()
        field.typeText(" (2 m)")
        let save = app.buttons["cue-translation-save"]
        if !save.isHittable { app.swipeUp() }
        XCTAssertTrue(save.isHittable)
        save.tap()
        let translation = app.staticTexts["detail-translation"]
        XCTAssertTrue(translation.waitForExistence(timeout: 5))
        XCTAssertTrue(translation.label.contains("2 m"))
        let saveCue = app.buttons["detail-save"]
        if !saveCue.isHittable { app.swipeUp() }
        if saveCue.label == "Lưu câu" { saveCue.tap() }
        app.terminate()
        app.launch()
        let review = app.buttons["open-review"]
        XCTAssertTrue(review.waitForExistence(timeout: 15))
        review.tap()
        let revised = app.staticTexts["review-translation-1"]
        XCTAssertTrue(revised.waitForExistence(timeout: 5))
        XCTAssertTrue(revised.label.contains("2 m"))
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
        let open = app.buttons["cue-word-open"]
        XCTAssertTrue(open.waitForExistence(timeout: 5))
        if !open.isHittable { app.swipeUp() }
        open.tap()
        let word = app.buttons["cue-word-cable"]
        if !word.isHittable { app.swipeUp() }
        XCTAssertTrue(word.waitForExistence(timeout: 5))
        word.tap()
        // Save an unresolved word without fabricating a translation or invoking
        // the system dictionary, whose data varies by simulator/device.
        let save = app.buttons["cue-word-save"]
        if !save.isHittable { app.swipeUp() }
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
        XCTAssertTrue(app.staticTexts["Chưa ghi nghĩa"].exists)
    }
}

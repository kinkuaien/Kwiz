import XCTest

/// Uses a separate simulator-only app identifier and an unreachable loopback URL.
/// Exercises the real system window controls and native glass navigation.
final class WindowTests: XCTestCase {
    @MainActor private func until(_ condition: @escaping () -> Bool, timeout: TimeInterval = 12) {
        let predicate = NSPredicate { _, _ in condition() }
        let expectation = XCTNSPredicateExpectation(predicate: predicate, object: nil)
        XCTAssertEqual(XCTWaiter.wait(for: [expectation], timeout: timeout), .completed)
    }

    @MainActor func testOfflineWindow() {
        continueAfterFailure = false
        let app = XCUIApplication(bundleIdentifier: "app.kwiz.qa.window")
        app.launch()
        let open = app.buttons["打开本地版"]
        XCTAssertTrue(open.waitForExistence(timeout: 45))
        open.tap()
        let home = app.buttons["kwiz.tab.0"], knowledge = app.buttons["kwiz.tab.3"]
        XCTAssertTrue(home.waitForExistence(timeout: 40))
        let window = app.windows.firstMatch
        let tablet = UIDevice.current.userInterfaceIdiom == .pad
        func capture(_ name: String) {
            print("KWIZ-TEST", name, window.frame)
            let shot = XCTAttachment(screenshot: app.screenshot())
            shot.name = name
            shot.lifetime = .keepAlways
            add(shot)
        }
        func swipeNavigation() {
            let mid = CGVector(dx: 0.5, dy: 0.5)
            XCTAssertTrue(home.isHittable && knowledge.isHittable)
            home.coordinate(withNormalizedOffset: mid).press(forDuration: 0.15, thenDragTo: knowledge.coordinate(withNormalizedOffset: mid))
            until { knowledge.isSelected }
            home.tap()
            until { home.isSelected }
        }
        if tablet {
            for angle: UIDeviceOrientation in [.portrait, .landscapeRight, .portraitUpsideDown, .landscapeLeft] {
                XCUIDevice.shared.orientation = angle
                until {
                    let frame = window.frame, tab = home.frame
                    return (frame.width > frame.height) == angle.isLandscape &&
                        tab.minX - frame.minX == 18 && tab.width == 64 && tab.height == 64 && home.isHittable
                }
                XCTAssertEqual(XCUIDevice.shared.orientation, angle)
                capture("iPad-\(angle.rawValue)")
            }
            swipeNavigation()
            let corner = window.coordinate(withNormalizedOffset: .init(dx: 0.994, dy: 0.99))
            let inner = window.coordinate(withNormalizedOffset: .init(dx: 0.54, dy: 0.935))
            corner.press(forDuration: 0.2, thenDragTo: inner)
            until { window.frame.width <= 700 && home.frame.minY > window.frame.midY }
            capture("iPad-compact")
        } else {
            XCUIDevice.shared.orientation = .portrait
            until { home.frame.minY > window.frame.midY && home.isHittable }
            capture("iPhone")
        }

        swipeNavigation()
        let start = app.buttons.matching(NSPredicate(format: "label CONTAINS '道新题' OR label CONTAINS '继续练习'")).firstMatch
        XCTAssertTrue(start.waitForExistence(timeout: 10))
        start.tap()
        let exit = app.buttons["保存退出"].firstMatch
        XCTAssertTrue(exit.waitForExistence(timeout: 10))
        XCTAssertTrue(exit.isHittable)
        XCTAssertFalse(home.exists)
        print("KWIZ-TEST exit", exit.frame)
        if tablet {
            // The iPad Air 11-inch test window's traffic lights reach y=75.
            XCTAssertGreaterThanOrEqual(exit.frame.minY - window.frame.minY, 75)
        }
        capture("compact-study")
        exit.tap()
        XCTAssertTrue(home.waitForExistence(timeout: 10))
        if tablet {
            let corner = window.coordinate(withNormalizedOffset: .init(dx: 0.985, dy: 0.991))
            let target = corner.withOffset(CGVector(dx: 1177 - corner.screenPoint.x, dy: 818 - corner.screenPoint.y))
            corner.press(forDuration: 0.2, thenDragTo: target)
            until { window.frame.width >= 760 && home.frame.maxX < 120 && home.isHittable }
            capture("iPad-expanded")
        } else {
            XCUIDevice.shared.orientation = .landscapeLeft
            until { window.frame.width > window.frame.height && !home.exists }
            XCTAssertTrue(app.buttons["题库"].firstMatch.waitForExistence(timeout: 10))
            capture("iPhone-landscape")
            XCUIDevice.shared.orientation = .portrait
            until { home.exists && home.isHittable }
        }
    }
}

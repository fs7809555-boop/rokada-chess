import XCTest

/// Touch the standard accessibility elements in the Release app, without the
/// Debug test script. Runs on the disposable simulator created by ios.sh.
final class PhoneTests: XCTestCase {
    let app = XCUIApplication()

    @MainActor private func visible(_ text: String, timeout: TimeInterval = 28,
                                    file: StaticString = #filePath, line: UInt = #line) -> XCUIElement {
        let filter = NSPredicate(format: text == "Ваш ход" ? "label CONTAINS %@ OR identifier == %@" : "label == %@ OR identifier == %@", text, text)
        let item = app.webViews.firstMatch.descendants(matching: .any).matching(filter).firstMatch
        if !item.waitForExistence(timeout: timeout) {
            let tree = XCTAttachment(string: app.debugDescription)
            tree.name = "Accessibility"
            tree.lifetime = .keepAlways
            add(tree)
            XCTFail("Missing element \(text)", file: file, line: line)
        }
        return item
    }

    @MainActor private func snapshot(_ name: String) {
        let screen = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        screen.name = name
        screen.lifetime = .keepAlways
        add(screen)
    }

    @MainActor func testReleaseGameAndCoach() throws {
        continueAfterFailure = false
        app.launch()
        let from = visible("e2, Пешка, белые", timeout: 35)
        XCTAssertTrue(from.isHittable)
        snapshot("iPhone-game")
        from.tap()
        visible("e4").tap()
        _ = visible("e4, Пешка, белые")
        _ = visible("Ваш ход")
        snapshot("iPhone-reply")
        visible("Тренер").tap()
        visible("Какой ход лучше?").tap()
        _ = visible("Показать на доске", timeout: 60)
        let engine = app.webViews.firstMatch.descendants(matching: .any)
            .matching(NSPredicate(format: "label CONTAINS %@", "Stockfish 19")).firstMatch
        XCTAssertTrue(engine.waitForExistence(timeout: 10), "Expected a Stockfish recommendation")
        snapshot("iPhone-coach")
        visible("Показать на доске").tap()
        _ = visible("e4, Пешка, белые")
        XCUIDevice.shared.orientation = .landscapeLeft
        let notation = visible("Новая игра")
        XCTAssertTrue(notation.isHittable)
        snapshot("iPhone-landscape")
        XCUIDevice.shared.orientation = .portrait
        visible("Школа").tap()
        visible("Начать курс").tap()
        visible("e4").tap()
        _ = visible("Дальше")
        snapshot("iPhone-lesson")
    }
}

import WebKit

/// The script is added to the main game frame before React loads preferences.
/// No text from a file is interpolated into executable JavaScript.
enum Bridge {
    static func gameScript(profile: [String: Any]) -> WKUserScript {
        let data = (try? JSONSerialization.data(withJSONObject: profile)) ?? Data("{}".utf8)
        let state = String(decoding: data, as: UTF8.self)
        let source = """
        (() => {
          if (location.protocol !== 'rokada:' || location.hostname !== 'localhost') return
          const send = (action, value = null) =>
            window.webkit.messageHandlers.rokada.postMessage({ action, value })
          window.RokadaNative = {
            pulse: () => send('pulse'),
            bars: (color,light) => send('bars',{color,light}),
            night: () => matchMedia('(prefers-color-scheme: dark)').matches,
            keepAwake: active => send('wake',active),
            share: text => send('share',text),
            restart: () => send('restart'),
            close: () => {}
          }
          let manual = '', linked = '', info = \(state)
          const limit = 6 * 1024 * 1024
          window.RokadaFiles = {
            clear: () => { manual = '' },
            addChunk: s => { if (manual.length+s.length>limit) return false; manual+=s; return true },
            save: () => { send('save',manual); manual='' },
            load: () => { manual=''; send('load') },
            readChunk: start => manual.slice(start,start+32768)
          }
          window.rokadaReceiveFile = (status,contents) => {
            manual = contents || ''
            window.rokadaFileResult?.(status)
          }
          window.RokadaProfile = {
            info: () => JSON.stringify(info),
            clear: () => { linked = '' },
            append: s => { if (linked.length+s.length>limit) return false; linked+=s; return true },
            connect: () => { send('connect',linked); linked='' },
            update: () => { send('update',linked); linked='' },
            disconnect: () => { linked=''; info={enabled:false,at:0,bytes:0,name:'',error:''}; send('disconnect') }
          }
          window.rokadaReceiveProfile = (status,snapshot) => {
            info = snapshot
            window.rokadaProfileResult?.(status)
          }
        })()
        """
        return WKUserScript(source: source, injectionTime: .atDocumentStart, forMainFrameOnly: true)
    }
}

final class MessageProxy: NSObject, WKScriptMessageHandler {
    weak var owner: GameController?
    init(_ owner: GameController) { self.owner = owner }
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, GameResources.isLocal(message.frameInfo.request.url),
              let body = message.body as? [String: Any], let action = body["action"] as? String else { return }
        owner?.handle(action, value: body["value"])
    }
}

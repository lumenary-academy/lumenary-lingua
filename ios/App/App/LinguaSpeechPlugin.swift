import AVFoundation
import Capacitor
import Foundation

/// Reads a word or phrase aloud with the device's own voices: `<Say>` in the lessons, through the
/// speechSynthesis stand-in in mobile/shell/app.js. Nothing is sent anywhere.
@objc(LinguaSpeechPlugin)
public class LinguaSpeechPlugin: CAPPlugin, CAPBridgedPlugin, AVSpeechSynthesizerDelegate {
    public let identifier = "LinguaSpeechPlugin"
    public let jsName = "LinguaSpeech"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "speak", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "getVoices", returnType: CAPPluginReturnPromise)
    ]

    private let synthesizer = AVSpeechSynthesizer()
    /// The call waiting for each utterance to finish.
    private var waiting: [ObjectIdentifier: CAPPluginCall] = [:]

    override public func load() {
        synthesizer.delegate = self
    }

    @objc func speak(_ call: CAPPluginCall) {
        let text = call.getString("text", "")
        let lang = call.getString("lang", "en")
        // The web's rate 1 is normal speed; AVSpeechUtterance's normal is AVSpeechUtteranceDefaultSpeechRate.
        let rate = Float(call.getDouble("rate", 1)) * AVSpeechUtteranceDefaultSpeechRate
        let pitch = Float(call.getDouble("pitch", 1))
        DispatchQueue.main.async {
            guard !text.isEmpty else {
                call.resolve()
                return
            }
            // A tap on the speaker plays even with the ring switch on silent, like any other play button.
            try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .spokenAudio, options: [.duckOthers])
            try? AVAudioSession.sharedInstance().setActive(true)
            let utterance = AVSpeechUtterance(string: text)
            utterance.voice = Self.voice(for: lang)
            utterance.rate = min(max(rate, AVSpeechUtteranceMinimumSpeechRate), AVSpeechUtteranceMaximumSpeechRate)
            utterance.pitchMultiplier = min(max(pitch, 0.5), 2)
            if self.synthesizer.isSpeaking {
                self.synthesizer.stopSpeaking(at: .immediate)
            }
            self.waiting[ObjectIdentifier(utterance)] = call
            self.synthesizer.speak(utterance)
        }
    }

    @objc func stop(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.synthesizer.stopSpeaking(at: .immediate)
            call.resolve()
        }
    }

    @objc func getVoices(_ call: CAPPluginCall) {
        let voices = AVSpeechSynthesisVoice.speechVoices().map { ["name": $0.name, "lang": $0.language] }
        call.resolve(["voices": voices])
    }

    /// A voice for a BCP 47 tag ("es", "en-GB"): the system's choice for it, else any voice of that language.
    private static func voice(for lang: String) -> AVSpeechSynthesisVoice? {
        if let voice = AVSpeechSynthesisVoice(language: lang) {
            return voice
        }
        let base = lang.lowercased().split(separator: "-").first.map(String.init) ?? lang
        return AVSpeechSynthesisVoice.speechVoices().first { $0.language.lowercased().hasPrefix(base) }
    }

    /// On the main queue, like everything that touches `waiting`.
    private func finish(_ utterance: AVSpeechUtterance) {
        waiting.removeValue(forKey: ObjectIdentifier(utterance))?.resolve()
        if !synthesizer.isSpeaking {
            try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
        }
    }

    public func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) {
        DispatchQueue.main.async { self.finish(utterance) }
    }

    public func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didCancel utterance: AVSpeechUtterance) {
        DispatchQueue.main.async { self.finish(utterance) }
    }
}

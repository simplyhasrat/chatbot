"""Local speech transcription and approximate speaker clustering."""
import argparse
import json
import numpy as np
from faster_whisper import WhisperModel
from resemblyzer import VoiceEncoder, preprocess_wav

parser = argparse.ArgumentParser()
parser.add_argument("audio")
parser.add_argument("--model", default="small")
args = parser.parse_args()

model = WhisperModel(args.model, device="cpu", compute_type="int8")
segments, _ = model.transcribe(args.audio, vad_filter=True)
segments = list(segments)
wav = preprocess_wav(args.audio)
encoder = VoiceEncoder(verbose=False)
centroids = []
result = []
for segment in segments:
    sample = wav[int(segment.start * 16000):int(segment.end * 16000)]
    speaker = "Unknown"
    if len(sample) >= 16000:
        embedding = encoder.embed_utterance(sample)
        scores = [float(np.dot(embedding, c)) for c in centroids]
        if scores and max(scores) >= 0.75:
            index = int(np.argmax(scores))
        else:
            index = len(centroids)
            centroids.append(embedding)
        speaker = "Speaker " + str(index + 1)
    result.append({"text": segment.text.strip(), "start": segment.start,
                   "end": segment.end, "speaker": speaker})
print(json.dumps({"segments": result}, ensure_ascii=False))

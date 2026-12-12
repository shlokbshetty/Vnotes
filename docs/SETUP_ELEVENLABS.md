<a id="elevenlabs-setup-top"></a>

# ElevenLabs Speech-to-Text Setup

Configure **ElevenLabs Scribe v2** automatic speech-to-text transcription for VNotes recordings.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/divider-dark.svg">
    <img alt="" src="assets/divider-light.svg" width="100%">
  </picture>
</p>

## Configuration Steps

1. Create an API key in your [ElevenLabs](https://elevenlabs.io) dashboard with **Speech-to-Text** permissions (`speech_to_text`).
2. Add the key to `backend/.env`:

   ```env
   ELEVENLABS_API_KEY=your_elevenlabs_api_key_here
   ```

3. Restart the backend (`npm run dev`). Upload a recording in the Workspace and click **Transcribe** (`POST /api/recordings/:id/transcribe`).

> [!NOTE]
> When `ELEVENLABS_API_KEY` is blank or left at the placeholder string, `transcriptionService.ts` falls back to a deterministic sample transcript so local UI testing remains unblocked without consuming API quota.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="diagrams/media-ai-pipeline-dark.svg">
    <img alt="VNotes Media Ingestion and AI Processing Pipeline" src="diagrams/media-ai-pipeline-light.svg" width="100%">
  </picture>
</p>

## Supported Media & Limits

| Property | Setting |
| --- | --- |
| **Audio Formats** | `.wav`, `.mp3`, `.m4a`, `.aac`, `.ogg`, `.flac`, `.webm` *(magic-byte verified)* |
| **Video Formats** | `.mp4`, `.mkv`, `.webm`, `.avi`, `.mov` *(magic-byte verified)* |
| **Max Upload Size** | `500 MB` default (`MAX_FILE_SIZE=524288000` bytes) |
| **Network Resilience** | `120s` timeout + bounded retries on transient HTTP `429`/`5xx` |
| **AI Rate Limit** | `15` requests per `15` minutes per IP (`RATE_LIMIT_AI_*`) |

## Troubleshooting

| Symptom | Likely Cause | Resolution |
| --- | --- | --- |
| Placeholder transcript returned | `ELEVENLABS_API_KEY` missing or default placeholder | Set valid key in `backend/.env` and restart server |
| `429 Too Many Requests` | Triggered `aiLimiter` (`15 req / 15m`) or ElevenLabs quota limit | Wait for window reset (`retryAfter` header/JSON) or check ElevenLabs billing |
| `415 Unsupported Media Type` | File extension spoofed or magic bytes unrecognized | Re-encode source media to standard MP3, WAV, M4A, WebM, or MP4 |

<p align="right"><a href="#elevenlabs-setup-top">↑ Back to top</a></p>

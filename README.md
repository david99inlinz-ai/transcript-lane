# Transcript Lane

Transcribe a batch of recordings locally. Drop two files while the first is still processing and each recording keeps its own player, language, progress and downloadable text.

[How the original file handler behaves](https://github.com/dkaraush/tinyasr/blob/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/web/index.html#L817-L863) · [Upstream fix](upstream/drop-guard.patch) · [Regression tests](test.mjs)

## Start

Use Python 3.10+ and a modern browser with WebAssembly, module workers and Web Audio. From this repository run

```sh
python prepare.py
python -m http.server 8000 --bind 127.0.0.1 --directory site
```

Open **http://127.0.0.1:8000/**. Choose the language for your next files, then select or drop recordings. Use **Save text** on each completed card before closing the tab. Removing one card releases its audio and text URLs. Refreshing clears the queue.

The first command downloads about 111 MB of pinned files from the original tinyasr repository and verifies each SHA-256 before unpacking it. Run `python prepare.py --models en-ru-uk` for just English, Russian and Ukrainian. The other choices are `zh` (Simplified or Traditional Chinese) and `ko` (Korean). If you request a language you have not prepared, the card reports the missing file. Prepare the model, then add the recording again. No account or speech API is needed.

**Privacy and limits.** The app fetches assets from your local server and processes recordings in the browser. It decodes one complete file at a time in memory. Use short recordings on memory-constrained devices. Supported inputs depend on the browser's codecs. This edition focuses on files with a manually selected language. It has no microphone, automatic language detection or persistent history. Check important transcripts against the recording.

## Why a queue

In [the pinned demo](https://github.com/dkaraush/tinyasr/blob/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/web/index.html#L560-L586), disabling the picker leaves the document drop handler live. Dropping B during A switches the player and clears shared text. The next commit of words from A can then appear under B. Our handler replay produced two requests, the player for B and words from A.

The [minimal patch](upstream/drop-guard.patch) guards the original file entry while the picker is disabled or a recording is in progress. It declines a second drop. Transcript Lane instead accepts both jobs. A dedicated worker handles one recording and is terminated at completion or failure. Results are bound to an increasing job ID even if the names match. The model is instantiated per file, trading some setup time for isolation.

## Verify

```sh
node test.mjs
# After preparing all three model groups
node test.mjs --engine
```

The first command checks overlapping jobs, late progress, failure recovery and joined text. The second also runs the actual engine twice on silence for English, Chinese and Korean. Tested with Node 24. In a separate browser check, two synthetic English WAV clips produced distinct transcripts on the correct cards. This is a routing test, not an accuracy benchmark.

To reproduce the original failure, use a clean, trusted checkout of [tinyasr at this revision](https://github.com/dkaraush/tinyasr/tree/c2e03f26442ab2e4b9e14c3919a85eede2f86d84) in a sibling directory named `tinyasr`. The replay runs the pinned page's actual entry and result handlers with stubbed audio decoding and worker messages. The first invocation should fail on the player mismatch. The patch changes only that disposable checkout.

```sh
node upstream/replay.mjs ../tinyasr/web/index.html
git -C ../tinyasr apply ../transcript-lane/upstream/drop-guard.patch
node upstream/replay.mjs ../tinyasr/web/index.html
```

## Credits

Transcript Lane is an independent application built on [dkaraush/tinyasr](https://github.com/dkaraush/tinyasr). The recognition engine and models come from upstream. See [NOTICE](NOTICE), [Apache-2.0](LICENSE) and [upstream model credits](https://github.com/dkaraush/tinyasr/blob/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/README.md#license). No audio, trained weights or compiled engine binaries are included in this repository.

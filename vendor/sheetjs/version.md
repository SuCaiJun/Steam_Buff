SheetJS CE 0.20.3 (mini browser build)
source: https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz
license: Apache-2.0

Steam Buff local modification, 2026-11-29. The donation-edition name importer opts in to `steamBuffRawText` when reading XLSX files. For shared strings, rich text, inline strings and cached string values, the reader can retain a separate literal value on the cell. It normalizes physical XML line endings before decoding entities and SpreadsheetML character escapes once. Only the native sort column reads this extra value. The standard cell value still comes from the upstream decoder.

Original bundled SHA-256: `0cb353f830d7288385492c83d277b058ddeac664ca51cf1393aa1fd3e2b70939`.

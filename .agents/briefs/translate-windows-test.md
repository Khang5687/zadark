# Brief: Windows VM test of the translate revamp

Parent: manager agent bfa8bd37. Repo `~/git/zadark`, branch `translate-revamp`. write=yes for scratch and `docs/local-translate-review.md` / `docs/translate-ui-check.md` only. No commits, no code edits: report bugs to the parent with evidence.

## Goal
Prove the revamp works inside real Zalo on Windows 11 (32-bit Zalo, x64 OS), the way a user meets it.

## Done when (each with a screenshot saved as a real PNG in your scratch)
1. Install the revamp build into the VM's Zalo; Zalo opens with ZaDark.
2. ZaDark settings › Dịch AI opens; the 3 cards render; nothing cut off.
3. Trên máy: 4B model is downloaded or downloads, then translating one English chat message into Vietnamese works (CPU is slow: up to ~60 s cold is normal).
4. "Dùng AI của bạn (Ollama, LM Studio)" row shows "Chưa thấy Ollama/LM Studio" (none installed).
5. API key › Tự nhập địa chỉ: type `https://example.com/v1` + model `x`, press Kiểm tra: a clear Vietnamese error, no crash.
6. API key › OpenAI with a fake key `sk-test`: Kiểm tra shows a wrong-key error (not "model not found").
7. "Xem so sánh" opens the table; tested models first; untested folded.
8. Đăng nhập › ChatGPT: the button opens the system browser to an OpenAI page (do not log in; close it). Then cancel in Zalo works.
9. External links (Lấy key ở đâu?, Xem chi tiết trên GitHub) open in the system browser, not inside Zalo.
10. Zalo stays responsive throughout (no freeze while probes run).

## How
- Build: `cd ~/git/zadark && yarn dist:pc`, copy `dist/zadark26.5.1-windows.zip` to your scratch, then restore the released files: `cp /Users/khangnguyen/tmp/agent-zd/rel261/zadark26.5.1-* ~/git/zadark/dist/` and check `cd ~/git/zadark/dist && shasum -a 256 -c SHA256SUMS-26.5.1` (7 OK). The released 26.5.1 files must end up unchanged.
- VM on the Omen (`ssh nas`, close stdin `< /dev/null`): `cd ~/zadark-winvm && docker compose start`. noVNC: `http://100.96.217.71:8006/` via the eval `browser` (open a tab named `winvm`). RAM is tight: stop the VM when done (`docker compose stop`).
- Files in: put the exe in `~/zadark-winvm/shared` on the Omen (scp), `ssh nas 'docker exec -d -w /shared zadark-winvm python3 -m http.server 8799' < /dev/null`, then in the VM PowerShell `iwr http://20.20.20.1:8799/<f> -OutFile C:\zd\<f> -UseBasicParsing`. Logs out: write to `\\host.lan\Data\`.
- Admin terminal: right-click Start (about 490,745) › "Terminal (Admin)". Zalo autostarts and steals focus: click the terminal before typing. Typing through noVNC: hold Shift for capitals/symbols (send key events, not paste).
- PowerShell 5.1: .ps1 files need a UTF-8 BOM; read HTTP replies as UTF-8 bytes.
- Install: close Zalo, run `C:\zd\zadark.exe install` (answer the ASAR-integrity question yes), start Zalo. The local API now needs a per-launch token, so test through the UI, not PowerShell calls (only `/health` is open).
- Prior Windows notes: `docs/local-translate-review.md` section "Windows VM".

## Report
Pass/fail per item with screenshot path, every bug with steps and evidence, and update the "Windows VM" check route in `docs/local-translate-review.md` (token note: test through the UI). Delete nothing outside your scratch.

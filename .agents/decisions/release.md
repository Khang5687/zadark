# Decisions: release
Scope: release. Current choices only; change one with `agent-home decisions set`.

- [publish-26-5] 2026-12-12: Publish ZaDark 26.5 on the fork after the real install works; show Vietnamese notes first. (owner: "Q1 yes")
- [notes-26-5] 2026-12-12: Approved ZaDark 26.5 Vietnamese release notes as drafted (Q2). (owner: "Q2 yes")
- [publish-26-5-1] 2026-12-12: Publish ZaDark 26.5.1 with the approved local-translate fix notes once the real reinstall (C5) works. (owner: "q4 eys")
- [test-12b] 2026-12-12: Download TranslateGemma 12B and compare it with 4B on the 6 context chats; delete it if not clearly better. (owner: "Q5 yes")
- [notes-26-5-1-switch-line] 2026-12-12: Add 'Sửa lỗi đổi model Dịch AI (4B/12B) nhưng vẫn dịch bằng model cũ.' to the 26.5.1 notes. (owner: "Q6 [OK to add one line to the 26.5.1 notes?] yes")
- [hold-26-5-1-windows] 2026-12-12: Hold 26.5.1 until the 3 Windows fixes are in, rebuilt and retested in the VM; notes add 'Sửa lỗi Dịch AI trên máy không chạy trên Windows.' and 'Sửa lỗi lần dịch đầu tiên báo lỗi khi máy tải model chậm.'; last line becomes 'Đã thử trên macOS và Windows 11.' (owner: "Q32 [Hold 26.5.1 for the Windows fixes] yes: Yes.")
- [release-26-6] 2026-12-13: Merge translate-revamp into main, version 26.6, normal release with 7 files + SHA256SUMS, Vietnamese notes as shown in Q52. (owner: "Q52 yes")

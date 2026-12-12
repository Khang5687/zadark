# Decisions: translate-revamp
Scope: translate-revamp. Current choices only; change one with `agent-home decisions set`.

- [audience] 2026-12-12: Revamped translate is for everyone who downloads the fork: safe for strangers' accounts, easy setup. (owner: "Q7 [Who is this for?] yes")
- [claude-api-key-only] 2026-12-12: Claude only via pay-as-you-go API key; no Pro/Max login, no setup-token, no running claude CLI. (owner: "Q8 [Claude: API key only, no plan sign-in?] yes")
- [plan-signin-chatgpt-only] 2026-12-12: [needs-build] First version plan sign-in: Sign in with ChatGPT only (official SIWC). (owner: "Q9 [Plan sign-ins in the first version: ChatGPT only?] yes")
- [use-pi-ai] 2026-12-12: [needs-build] Build providers on @earendil-works/pi-ai. (owner: "Q10 [Build on the pi-ai library?] yes")
- [settings-layout] 2026-12-12: [needs-build] One Dịch AI page: list of choices (Trên máy / Đăng nhập ChatGPT / API key), then target language + footnotes, techy items and debug buttons in folded Nâng cao. Demo page first, build after OK. (owner: "Q11 [New settings layout?] yes")
- [pc-only-plus-windows] 2026-12-12: [needs-build] New AI choices PC only for now (web extension unchanged), and the Windows build must be made to work; test on a Windows VM on the Omen, logging into Zalo there only if needed. (owner: "Yes, but we also need to make the Windows build work because, last time I checked, the Windows build doesn't work on most of the things")
- [windows-vm] 2026-12-12: Windows 11 test VM on the Omen via dockur/windows, 6 GB RAM, 80 GB disk, run only while testing. (owner: "Q13 [Windows test VM on the Omen?] yes: Yes.")
- [vm-zalo-account] 2026-12-12: VM logs in with a second Zalo account on a spare number if the owner has one; otherwise his main account once, at the very end. (owner: "Q14 [Which Zalo account logs in on the VM?] yes: [a] if you have a spare number. Otherwise [b].")
- [cloud-failure] 2026-12-12: [needs-build] When a cloud AI fails: show the error plus a 'Dịch bằng AI trên máy' button if the local model is downloaded; never switch AI automatically. (owner: "Q15 [What happens when a cloud AI fails?] yes: Yes.")
- [cloud-context-privacy] 2026-12-12: [needs-build] Send chat context to cloud AIs, but tell users about the privacy risk and advise them to turn off the provider's default data-training settings. (owner: "we got to let the people know about the privacy concerns when it comes to using cloud-based AI")

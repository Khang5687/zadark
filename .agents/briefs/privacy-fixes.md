# Privacy card fixes (cloud-privacy.json)

Checked 2026-12-12 by 4 read-only fact checkers (FactOpenAI, FactAnthropicGoogle, FactDeepseekOpenRouter, FactGroqXaiMistral) against each provider's own pages.
Target file: `src/pc/local-translate/cloud-privacy.json`. Link fixes for `keyUrl` live in `src/pc/local-translate/cloud-provider.js`.

Owner decisions (via manager bfa8bd37, 2026-12-12):
- Gemini Contributor Tier line: **removed** everywhere on the Google card.
- Ollama `:cloud` models: **hidden** in ZaDark, so the Ollama card stays "Không gửi lên mạng". Needs a code change in `cloud-ai.js:429` (`probeLocalServer`): also drop names matching `/[:-]cloud$/i`. Source for why: "Cloud models run in Ollama's cloud while remaining available to local tools and integrations through Ollama." https://docs.ollama.com/cloud

Format: `old` -> `new`, then the source. "old" is the exact current text in the JSON.

---

## openai

1. `lines[0]`
   - old: `Dạy AI: không ("not used to train or improve OpenAI models unless you explicitly opt in"). Ngoại lệ nhỏ: với một nhóm khách hàng API, OpenAI có thể dùng nội dung để huấn luyện bộ lọc an toàn, không phải để dạy mô hình chính.`
   - new: `Dạy AI: không ("not used to train or improve OpenAI models (unless you explicitly opt in to share data with us)"). Ngoại lệ: với một nhóm khách hàng API tự đăng ký (không qua đội bán hàng, không có chế độ lưu giữ đặc biệt), OpenAI có thể dùng nội dung để huấn luyện bộ lọc an toàn và đánh giá an toàn, không phải để dạy mô hình chính.`
   - why: quote was cut; "nhỏ" hides that the group is normal self-serve users, and "safety evaluations" was left out.
   - source: "For a limited subset of API customers who do not have modified retention enabled and are not managed by our sales team, we may use API content to train safety classifiers and conduct safety evaluations" https://help.openai.com/en/articles/5722486 ; https://developers.openai.com/api/docs/guides/your-data
2. `lines[2]` (WRONG)
   - old: `Người đọc: chưa rõ cho nội dung bị gắn cờ.`
   - new: `Người đọc: có thể. Nhân viên OpenAI được cấp quyền (hỗ trợ kỹ thuật, điều tra lạm dụng, tuân thủ pháp luật) và nhà thầu bên ngoài (chỉ để kiểm tra lạm dụng).`
   - source: "limited to (1) authorized employees that require access for engineering support, investigating potential platform abuse, and legal compliance and (2) specialized third-party contractors… solely to review for abuse and misuse." https://openai.com/enterprise-privacy/
3. `unconfirmed` (WRONG)
   - old: `["Người đọc nội dung ở chế độ mặc định: tài liệu OpenAI không nói rõ."]`
   - new: `[]`
4. `sources`: add `https://openai.com/enterprise-privacy/`.
5. `settingsLabel`
   - old: `Mở Data Retention của OpenAI`
   - new: `Mở Data Retention của OpenAI (chỉ hiện khi đã được OpenAI duyệt)`
   - source: "Once your organization has been approved… you'll see a Data Retention tab" https://developers.openai.com/api/docs/guides/your-data

Links: `settingsUrl` right path (login wall, tab only after approval). `keyUrl` `https://platform.openai.com/api-keys` OK.

---

## chatgpt

1. `headline` (MISLEADING: leaves out Go; implies ZaDark requests are trained on, which is unknown)
   - old: `Gói Free, Plus, Pro của ChatGPT mặc định cho OpenAI dùng nội dung để dạy AI. Chưa rõ nút tắt có áp dụng cho ZaDark.`
   - new: `Gói Free, Go, Plus, Pro của ChatGPT mặc định cho OpenAI dùng cuộc trò chuyện để dạy AI. Chưa rõ yêu cầu từ ZaDark có bị dùng để dạy AI hay không.`
   - source: "On personal workspaces with ChatGPT Free, Plus, or Pro, data sharing is enabled by default." https://help.openai.com/en/articles/7730893 ; Sign in with ChatGPT docs never mention training: https://developers.openai.com/siwc/llms-full.txt
2. `lines[0]` (WRONG on Go)
   - old: `Dạy AI: Free, Plus, Pro: có ("data sharing is enabled by default"). Go: chưa rõ. Business, Enterprise, Edu: không.`
   - new: `Dạy AI (với chat trong ChatGPT): Free, Plus, Pro: có ("data sharing is enabled by default"). Go: có thể ("OpenAI may use conversations to improve model performance"), tắt được. Business, Enterprise, Edu: không.`
   - source: "OpenAI may use conversations to improve model performance and safety. You can opt out of having your data used for training at any time." https://help.openai.com/en/articles/11989085
3. `lines[1]`
   - old: `Bấm 👍/👎 vẫn cho OpenAI dùng cả cuộc trò chuyện đó để dạy AI.`
   - new: `Bấm 👍/👎 trong ChatGPT: OpenAI có thể dùng cả cuộc trò chuyện đó để dạy AI, kể cả khi đã tắt.`
   - source: "the entire conversation associated with that feedback may be used to train our models" https://help.openai.com/en/articles/5722486
4. `lines[2]`, first sentence only
   - old: `Lưu bao lâu: chat đã lưu giữ đến khi bạn xóa, sau đó xóa trong vòng 30 ngày.`
   - new: `Lưu bao lâu: chat đã lưu giữ đến khi bạn xóa, sau đó xóa trong vòng 30 ngày (trừ khi cần giữ lâu hơn vì an ninh hoặc pháp lý).`
   - rest of the line stays. Note: the store:false part is true; pi-ai sends it (`openai-responses.js:266`), not ZaDark's own code.
   - source: "within 30 days, unless… OpenAI must retain it longer for security or legal obligations" https://help.openai.com/en/articles/8983778
5. `lines[3]` (quote cut; too sure for ZaDark requests)
   - old: `Người đọc: có ("we review conversations to improve our systems").`
   - new: `Người đọc (với chat trong ChatGPT): có ("we review conversations to improve our systems and to ensure the content complies with our policies and safety requirements"). Với yêu cầu từ ZaDark: chưa rõ.`
   - source: https://help.openai.com/en/articles/6783457
6. `lines[5]` (OVERSTATED)
   - old: `Việc dùng gói: ZaDark dùng lượt của gói ChatGPT của bạn. Tài khoản Free không được dùng gói trong ứng dụng thương mại; chia sẻ gói chỉ dành cho Go, Plus, Pro và Business.`
   - new: `Việc dùng gói: ZaDark dùng lượt của gói ChatGPT của bạn. Ứng dụng thương mại chỉ dùng được gói Go, Plus, Pro, Business. ZaDark là mã nguồn mở: trang trợ giúp nói công cụ mã nguồn mở dùng được với mọi tài khoản, nhưng tài liệu cho nhà phát triển chỉ nêu Plus và Pro.`
   - source: "Supported open-source tools remain available to all ChatGPT users." https://help.openai.com/en/articles/20001542 ; "Eligible ChatGPT Plus and Pro users can use their ChatGPT plan for AI requests in your product." https://developers.openai.com/siwc/llms-full.txt
7. `unconfirmed`: delete `Gói Go có bị dùng để dạy AI mặc định hay không.` (now answered, see 2).
8. `sources`: add `https://help.openai.com/en/articles/11989085`.

Links: `settingsUrl` `https://chatgpt.com/settings/data-controls` OK (login wall). `usageUrl` `https://chatgpt.com/settings/usage` OK, documented: "Link from your tool's usage-tracking pages to ChatGPT Settings → Usage". Vietnamese menu labels in `offSteps` match https://help.openai.com/vi-vn/articles/7730893 exactly.

---

## anthropic (all correct; 2 lines slightly too sure)

1. `lines[1]`
   - old: `Lưu bao lâu: xóa trong vòng 30 ngày. Chat bị gắn cờ: tin nhắn tối đa 2 năm, điểm an toàn tối đa 7 năm. Phản hồi: 5 năm.`
   - new: `Lưu bao lâu: xóa trong vòng 30 ngày (lâu hơn nếu luật yêu cầu). Chat bị gắn cờ: tin nhắn tối đa 2 năm, điểm an toàn tối đa 7 năm. Phản hồi: 5 năm.`
   - source: "within 30 days… except: … In compliance with the law" https://privacy.claude.com/en/articles/7996866
2. `lines[2]`
   - old: `Người đọc: có. "Anthropic Human Review" (một nhóm nhỏ đọc nội dung mà bộ lọc an toàn tự động gắn cờ) bật sẵn. Tắt cần Enterprise Data Controls (bản beta, theo hợp đồng).`
   - new: `Người đọc: có thể. "Anthropic Human Review" (một nhóm nhỏ có thể đọc nội dung mà bộ lọc an toàn tự động gắn cờ) bật sẵn. Chỉ tổ chức doanh nghiệp đủ điều kiện mới tắt được (Enterprise Data Controls, bản beta).`
   - source: "a small, specialized team at Anthropic can review what it finds… on by default"; "Eligible enterprise organizations on Claude Platform can get both" https://platform.claude.com/docs/en/manage-claude/enterprise-frontier-safeguards/human-review-and-access-transparency
3. `headline` (optional; ZaDark has no 👍/👎 button)
   - old: `Anthropic không dùng tin nhắn gửi qua API để dạy AI, trừ khi bạn bấm 👍/👎 gửi phản hồi hoặc tự chọn chia sẻ.`
   - new: `Anthropic không dùng tin nhắn gửi qua API để dạy AI, trừ khi bạn tự gửi phản hồi cho Anthropic hoặc tự chọn chia sẻ.`
   - source: https://privacy.claude.com/en/articles/7996868

Links: `settingsUrl` OK (policy page, label says "Đọc"). `keyUrl` `https://platform.claude.com/settings/keys` redirects to `https://platform.claude.com/keys/api-keys`; optional switch to the final URL.

---

## google (owner: Contributor Tier removed)

1. `lines[0]` (too sure)
   - old: `Một thẻ cho cả key miễn phí và key trả phí. ZaDark không tự biết key thuộc gói nào (Google không có cách hỏi), nên thẻ lấy mức đỏ cho an toàn.`
   - new: `Một thẻ cho cả key miễn phí và key trả phí. ZaDark không tự biết key thuộc gói nào (tài liệu Google không nêu cách nào để hỏi), nên thẻ lấy mức đỏ cho an toàn.`
   - source: tier is only shown in the UI: "On the Projects page, you'll be able to see your project's tier… under the Billing Tier column." https://ai.google.dev/gemini-api/docs/billing
2. `lines[1]` (wording)
   - old: `… Người dùng ở EU/EEA, Thụy Sĩ, Anh được áp dụng luật gói trả phí kể cả khi dùng miễn phí. Việt Nam thì không.`
   - new: `… Người dùng ở EU/EEA, Thụy Sĩ, Anh được áp dụng quy định dùng dữ liệu của gói trả phí kể cả khi dùng miễn phí. Việt Nam thì không.`
   - source: "the terms under \"How Google uses Your Data\" in \"Paid Services\" apply to all Services" https://ai.google.dev/gemini-api/terms
3. `lines[2]` (Contributor Tier removed)
   - old: `Gói trả phí: không dạy AI. Hai ngoại lệ: "Contributor Tier" (chỉ mời) và nhật ký bạn tự chọn chia sẻ.`
   - new: `Gói trả phí: không dạy AI, trừ nhật ký bạn tự chọn chia sẻ.`
   - source: shared datasets are "processed in accordance with… Unpaid Services"; Contributor Tier covers only "Gemini 4 Argon / Gemini 4 Hydrogen", none of ZaDark's Gemini models https://ai.google.dev/gemini-api/docs/logs-policy
4. `offSteps[0]` (incomplete)
   - old: `Gói miễn phí: không có nút tắt. Cách duy nhất là gắn thanh toán (billing) vào dự án Google Cloud của key.`
   - new: `Gói miễn phí: không có nút tắt. Cách duy nhất là gắn tài khoản thanh toán (billing) vào dự án Google Cloud của key và nạp trước tối thiểu 5 USD nếu Google yêu cầu (Prepay).`
   - source: "linking a billing account and prepaying to add a minimum of $5"; "New users default to the Prepay billing plan." https://ai.google.dev/gemini-api/docs/billing
5. `offSteps[1]` (MISLEADING: the user can't send store=false, and ZaDark doesn't)
   - old: `Gói trả phí, dự án mới từ 2026-10-26 lưu yêu cầu mặc định (store=true). Tắt ở AI Studio › Logs, hoặc gửi store=false.`
   - new: `Gói trả phí: dự án tạo từ 2026-10-26 trở đi lưu yêu cầu mặc định (store=true) trong 55 ngày. ZaDark không gửi store=false, nên muốn tắt hãy vào AI Studio › Logs › Settings và tắt ghi log Generate Content API.`
   - source: "turn off Generate Content API logging in the Settings panel of the Logs and Datasets dashboard" https://aistudio.google.com/docs/changelog (Oct 26 2026)
   - If the backend later sends `store:false` itself (code review S8), change the second sentence to `ZaDark gửi store=false nên các yêu cầu từ ZaDark không bị lưu.` Only after that ships.
6. `offStepsNote` (Contributor Tier removed)
   - old: `Gói trả phí vẫn có thể bị dạy AI nếu dự án tham gia Contributor Tier (chỉ mời). Không có cách nào để ứng dụng kiểm tra điều này.`
   - new: `Dự án đã lưu log từ trước 2026-10-26 giữ nguyên cài đặt cũ. Log đã lưu vào dataset không tự hết hạn.`
   - source: "Existing projects keep their current setting." https://aistudio.google.com/docs/changelog ; "Logs stored in datasets don't have set retention periods." https://ai.google.dev/gemini-api/docs/logs-policy
7. `tiers[free].lines[2]` (slight overstatement)
   - old: `Người đọc: có. Người của Google có thể đọc, sau khi tách khỏi tài khoản, key và dự án của bạn.`
   - new: `Người đọc: có. Người đánh giá (human reviewers) có thể đọc, sau khi Google tách dữ liệu khỏi tài khoản, key và dự án của bạn.`
   - source: "human reviewers may read, annotate, and process your API input and output" https://ai.google.dev/gemini-api/terms
8. `tiers[paid].lines[0]` (Contributor Tier removed)
   - old: `Dạy AI: không (trừ Contributor Tier hoặc nhật ký bạn chọn chia sẻ).`
   - new: `Dạy AI: không (trừ nhật ký bạn chọn chia sẻ).`
9. `tiers[paid].lines[1]` (Grounding applies only if used; ZaDark doesn't)
   - old: `Lưu bao lâu: nhật ký chống lạm dụng 55 ngày. Nhật ký yêu cầu của bạn: 55 ngày mặc định, chỉnh được 7/14/28/55. Grounding với Google Search: 30 ngày, không tắt được.`
   - new: `Lưu bao lâu: nhật ký chống lạm dụng 55 ngày. Nhật ký yêu cầu của bạn: 55 ngày mặc định, chỉnh được 7/14/28/55. (Grounding với Google Search giữ 30 ngày, nhưng ZaDark không dùng Grounding.)`
   - source: "There is no way to disable the storage of this information if you use Grounding with Google Search." https://ai.google.dev/gemini-api/docs/zdr

Links: `settingsUrl` `https://aistudio.google.com/logs` OK (toggle is in its Settings panel). `keyUrl` `https://aistudio.google.com/apikey` works; docs now use `https://aistudio.google.com/api-keys` (optional switch).
Side note (not a card line): `gemini-2.5-flash` in `cloud-provider.js` is deprecated; since 2026-12-01 calls to it run and bill as `gemini-3.5-flash-lite` (https://aistudio.google.com/docs/changelog, Dec 1 2026).

---

## deepseek (1 wrong line; rest correct)

1. `lines[0]` (WRONG)
   - old: `Dạy AI: có thể. Điều khoản sử dụng 4.3: có thể dùng tin nhắn "ở mức tối thiểu" sau khi gỡ danh tính. Điều khoản API cho nhà phát triển không nhắc đến huấn luyện.`
   - new: `Dạy AI: có thể. Điều khoản sử dụng 4.3: có thể dùng tin nhắn và câu trả lời "ở mức tối thiểu" sau khi gỡ danh tính. Điều khoản API là phần bổ sung của Điều khoản sử dụng, nên mục 4.3 cũng áp dụng cho API.`
   - source: API terms are "a Specific Agreement to the 'DeepSeek Terms of Use'" and mention "training other models (such as model distillation)" https://cdn.deepseek.com/policies/en-US/deepseek-open-platform-terms-of-service.html ; ToU 1.1 Services include "application programming interfaces (APIs)" https://cdn.deepseek.com/policies/en-US/deepseek-terms-of-use.html
2. `unconfirmed[1]`: `Nút đó có áp dụng cho cuộc gọi API hay không.` can stay (the menu path and toggle scope are still not documented), but the "4.3 covers the API" part is now settled.

Links: `settingsUrl` OK (ToU page, label "Đọc" is honest). `keyUrl` `https://platform.deepseek.com/api_keys` OK (login wall).

---

## openrouter (1 wrong, 3 overstated; deny confirmed in code at cloud-ai.js:249, :461)

1. `lines[0]` (quote WRONG)
   - old: `Dạy AI: OpenRouter không dùng (tùy chọn "use your data" tắt sẵn). Một số công ty đứng sau có thể dạy AI, nhưng ZaDark gửi provider.data_collection = "deny" trong mọi yêu cầu để bỏ qua họ.`
   - new: `Dạy AI: OpenRouter không dùng (tùy chọn "OpenRouter Use of Inputs/Outputs" tắt sẵn). Một số công ty đứng sau có thể dạy AI, nhưng ZaDark gửi provider.data_collection = "deny" trong mọi yêu cầu để bỏ qua họ (theo danh sách OpenRouter tự theo dõi).`
   - source: "OpenRouter Use of Inputs/Outputs: … Off by default." https://openrouter.ai/docs/guides/privacy/data-collection ; deny list is "our best knowledge" https://openrouter.ai/docs/guides/routing/provider-selection
2. `lines[1]` (incomplete + CSAM date overstated)
   - old: `Lưu bao lâu: OpenRouter không lưu tin nhắn trừ khi bạn bật "Private Input & Output Logging". Từ 2026-10-27 OpenRouter quét nội dung xâm hại trẻ em (CSAM); nội dung bị gắn cờ có thể bị giữ. Mỗi công ty phía sau có mức lưu riêng.`
   - new: `Lưu bao lâu: OpenRouter không lưu tin nhắn trừ khi bạn tự bật lưu ("Private Input & Output Logging" hoặc "OpenRouter Use of Inputs/Outputs"). Ngoại lệ: một số nơi chạy model ("Safety Retention") có thể giữ tin nhắn để chống lạm dụng, không dùng để dạy AI. OpenRouter thông báo ngày 2026-10-27 sẽ quét nội dung xâm hại trẻ em (CSAM); nội dung bị gắn cờ có thể bị giữ để người xem xét. Mỗi công ty phía sau có mức lưu riêng.`
   - source: "Requests to Safety Retention endpoints are the exception: OpenRouter or the provider may retain prompts and responses from any request, only to prevent abuse, and not for training." https://openrouter.ai/docs/guides/privacy/data-collection ; "Planned update (October 27, 2026): OpenRouter will screen all inference requests" https://openrouter.ai/docs/guides/features/zdr
3. `lines[2]`
   - old: `Người đọc: OpenRouter chỉ với nội dung bị gắn cờ CSAM. Công ty phía sau: tùy từng nơi.`
   - new: `Người đọc: OpenRouter nêu rõ người xem xét nội dung bị gắn cờ CSAM; các trường hợp khác tài liệu không nói. Công ty phía sau: tùy từng nơi.`
   - source: "Content flagged as potential CSAM may be retained for human review" https://openrouter.ai/docs/guides/features/zdr
4. `lines[4]` (label overstated; Google part WRONG for default accounts)
   - old: `Công tắc thêm (mặc định tắt): "Không lưu dữ liệu" (Zero Data Retention, zdr: true). Bật thì nhiều model, nhất là của Google, sẽ không dùng được.`
   - new: `Công tắc thêm (mặc định tắt): chỉ dùng nơi không lưu dữ liệu (Zero Data Retention, zdr: true). Theo mặc định của tài khoản cá nhân, nơi "Safety Retention" (có thể giữ để chống lạm dụng) vẫn được dùng. Nếu trong cài đặt OpenRouter bạn chọn "ZDR only", phần lớn model Google sẽ không dùng được.`
   - source: "ZDR only | Excludes endpoints that use Safety Retention. Most Google models become unavailable." and "all other accounts default to Allow Safety Retention" https://openrouter.ai/docs/guides/features/zdr
   - Also check the UI label of the ZDR switch: if it says "Không lưu dữ liệu", rename to `Chỉ dùng nơi không lưu dữ liệu (ZDR)`.

Links: `settingsUrl` `https://openrouter.ai/settings/privacy` OK (login wall). The "Use of Inputs/Outputs" switch is at `https://openrouter.ai/workspaces/default/settings`. `keyUrl` `https://openrouter.ai/settings/keys` OK.

---

## groq (correct but understated)

1. `lines[0]`
   - old: `Dạy AI: không. Thỏa thuận dịch vụ 4.2: Groq không "access, use, store, or retain Inputs or Outputs except as necessary". Không có điều khoản cho phép huấn luyện.`
   - new: `Dạy AI: không. Thỏa thuận dịch vụ 4.2: Groq "is not permitted to use Inputs or Outputs for training" trừ khi bạn cho phép rõ ràng.`
   - source: "Groq is not permitted to use Inputs or Outputs for training or fine-tuning any AI Model Services or other models, unless explicitly granted permission or instructed by Customer." https://console.groq.com/docs/legal/services-agreement
2. `lines[1]`
   - old: `Lưu bao lâu: mặc định không lưu gì. Tối đa 30 ngày, chỉ khi xử lý sự cố hoặc kiểm tra lạm dụng.`
   - new: `Lưu bao lâu: mặc định không lưu nội dung. Tối đa 30 ngày khi xử lý sự cố hoặc kiểm tra lạm dụng (lâu hơn nếu luật bắt buộc).`
   - source: "retained for up to 30 days, unless legally required to retain longer." https://console.groq.com/docs/your-data
3. `lines[3]`
   - old: `Dữ liệu nằm ở: Mỹ (kho lưu trữ Google Cloud).`
   - new: `Dữ liệu được lưu ở: Mỹ (kho Google Cloud). Nơi xử lý: chưa nêu.`
   - source: "All customer data is retained in Google Cloud Platform (GCP) buckets located in the United States." https://console.groq.com/docs/your-data
4. `offStepsNote` (pages disagree on "all" vs "eligible")
   - old: `Không có gì để tắt cho việc huấn luyện. Zero Data Retention mở cho mọi người dùng ở Data Controls.`
   - new: `Không có gì để tắt cho việc huấn luyện. Muốn Groq không lưu gì: quản trị viên bật Zero Data Retention ở Data Controls.`
   - source: "All customers may enable Zero Data Retention (ZDR)" https://console.groq.com/docs/your-data vs "Eligible Customers may enable…" https://console.groq.com/docs/legal/services-agreement

Links: `settingsUrl` `https://console.groq.com/settings/data-controls` OK (login wall). `keyUrl` `https://console.groq.com/keys` OK.

---

## xai (1 wrong; 2 links stale; pages now branded SpaceXSI)

1. `lines[1]`
   - old: `Lưu bao lâu: 30 ngày rồi tự động xóa.`
   - new: `Lưu bao lâu: 30 ngày để kiểm tra lạm dụng rồi tự động xóa (lâu hơn nếu bị gắn cờ và luật bắt buộc).`
   - source: "unless… legally required to retain them because, for example, they are flagged" https://x.ai/legal/faq-enterprise
2. `lines[3]` (misleading: ZaDark can't use the US endpoint)
   - old: `Dữ liệu nằm ở: máy chủ toàn cầu "không đảm bảo" vùng. us.api.x.ai đảm bảo ở Mỹ.`
   - new: `Dữ liệu nằm ở: ZaDark dùng máy chủ toàn cầu, nơi xử lý "not guaranteed". Máy chủ Mỹ (us.api.x.ai) chỉ chạy grok-4.7 và grok-4.6.`
   - source: "The US endpoint currently serves two models, grok-4.7 and grok-4.6" https://docs.x.ai/developers/advanced-api-usage/regions (ZaDark uses grok-4.3 / grok-4.5, `cloud-provider.js:96-97`)
3. `offStepsNote` (WRONG: a ZDR switch exists)
   - old: `Không có gì để tắt. Chỉ cần không tham gia ưu đãi credit đổi lấy dữ liệu.`
   - new: `Không cần tắt huấn luyện, chỉ cần không tham gia ưu đãi credit đổi lấy dữ liệu. Muốn không lưu 30 ngày: quản trị nhóm bật Zero Data Retention ở Team Settings (nếu tài khoản có mục này).`
   - source: "Open Team Settings and find the Zero Data Retention (ZDR) row, then click Enable." https://docs.x.ai/developers/faq/security
4. `settingsUrl` (old copy, no ZDR section)
   - old: `https://docs.x.ai/console/faq/security`
   - new: `https://docs.x.ai/developers/faq/security`
5. `sources[0]`: same swap as 4.

Links: `keyUrl` in `cloud-provider.js:92`
   - old: `https://console.x.ai`
   - new: `https://console.x.ai/team/default/api-keys`

---

## mistral (correct; small additions)

1. `headline`
   - old: `Gói miễn phí của Mistral có thể dùng dữ liệu để dạy AI. Gói trả phí theo lượt: chưa rõ mặc định.`
   - new: `Gói miễn phí của Mistral có thể dùng dữ liệu để dạy AI. Gói trả theo lượt: tài liệu chỉ nói bạn có quyền từ chối, nên hãy tự tắt.`
   - source: "Your Input and Output, subject to your opt-out" https://legal.mistral.ai/terms/privacy-policy (§3); "Customers retain full control over this processing and have the right to opt out." https://help.mistral.ai/en/articles/347617
2. `lines[3]`
   - old: `Dữ liệu nằm ở: EU mặc định. Mỹ nếu gọi endpoint Mỹ.`
   - new: `Dữ liệu nằm ở: EU mặc định. Mỹ nếu gọi endpoint Mỹ. Tùy tính năng, có thể tạm chuyển ra ngoài EU.`
   - source: "your data can be temporarily transferred outside of the European Union" https://help.mistral.ai/en/articles/347629
3. `offStepsNote`, last sentence
   - old: `Zero Data Retention chỉ có ở gói trả theo lượt dùng, theo yêu cầu.`
   - new: `Zero Data Retention chỉ có ở gói trả theo lượt dùng: phải gửi yêu cầu kèm lý do, Mistral có thể từ chối.`
   - source: "you must provide sufficient detail of your legitimate reasons"; "at our discretion, approve or deny it" https://help.mistral.ai/en/articles/347612
4. `sources`: add `https://help.mistral.ai/en/articles/347612`.

Links: `settingsUrl` `https://admin.mistral.ai` right site (login wall; sub-page still unconfirmed). `keyUrl` `https://console.mistral.ai/api-keys` probably right (login wall). Toggle path in `offSteps` exact per https://help.mistral.ai/en/articles/455207.

---

## minimax (card honest; links only)

- `settingsUrl` `https://platform.minimax.io`: could not be checked (fetch failed: "HTTP redirect has no Location"). Keep.
- `keyUrl` in `cloud-provider.js:112`
  - old: `https://platform.minimax.io/user-center/basic-information/interface-key`
  - new: `https://platform.minimax.io/console/keys` (the old path redirects there; login wall)

---

## ollama (owner: hide `:cloud` models; card text stays)

- No card text change. The card stays true only once `cloud-ai.js:429` also filters `/[:-]cloud$/i`. Ship both together.
- `settingsUrl` `https://ollama.com/download` OK.

---

## lmstudio (correct by default)

1. `lines[1]`
   - old: `Dữ liệu nằm ở: trên máy bạn (cổng 1234 của máy này).`
   - new: `Dữ liệu nằm ở: trên máy bạn (cổng 1234). Nếu bật LM Link, mô hình có thể chạy trên máy khác của bạn qua kết nối mã hóa đầu-cuối.`
   - source: "Any model in your LM Link network can be used as if they are local… just by pointing to localhost:1234"; "end-to-end encrypted connections" https://lmstudio.ai/docs/lmlink/basics/faq
2. `settingsUrl` (homepage now pushes "LM Studio Bionic")
   - old: `https://lmstudio.ai`
   - new: `https://lmstudio.ai/download`
3. `sources`: add `https://lmstudio.ai/docs/app/offline`, `https://lmstudio.ai/docs/lmlink/basics/faq`.

---

## Bump

- `checkedOn` stays `2026-12-12` (all checks ran that day).

---

## docs/translate-revamp-facts.md Part 2 (3 updates)

1. **Line 83, ChatGPT plan row, column (a):**
   - old: `**Go:** not listed in the training text, **UNCONFIRMED**.`
   - new: `**Go: may train, opt-out** ("OpenAI may use conversations to improve model performance and safety. You can opt out of having your data used for training at any time." https://help.openai.com/en/articles/11989085).`
2. **Line 82, OpenAI API row, column (d) "Can humans read?":**
   - old: `Implied yes for flagged content: the docs say content is "excluded from human review" only under special plans. Default wording: **UNCONFIRMED**`
   - new: `**Yes, may.** "Our access to API business data stored on our systems is limited to (1) authorized employees that require access for engineering support, investigating potential platform abuse, and legal compliance and (2) specialized third-party contractors… solely to review for abuse and misuse." https://openai.com/enterprise-privacy/`
   - Same row, column (a): the safety-classifier catch applies to self-serve customers ("not managed by our sales team") and also covers "safety evaluations" (https://help.openai.com/en/articles/5722486).
3. **Line 90, xAI API row, column (b) "Off switch":**
   - old: `Nothing to switch off. Just don't join a credits-for-data offer.`
   - new: `Training: nothing to switch off; just don't join a credits-for-data offer. Storage: a team admin can turn on Zero Data Retention: "Open Team Settings and find the Zero Data Retention (ZDR) row, then click Enable." https://docs.x.ai/developers/faq/security`
   - Same row, Sources: replace `docs.x.ai/console/faq/security` with `docs.x.ai/developers/faq/security`; note `us.api.x.ai` serves only grok-4.7 / grok-4.6.

# So sánh model Dịch AI trong ZaDark

Kiểm tra ngày 2026-12-12. Trang này giúp bạn chọn model: điểm dịch, tốc độ, chi phí và mức riêng tư, đặt cạnh nhau.

## Cách kiểm tra

- 30 tin nhắn kiểu Zalo: 15 tin Anh→Việt, 15 tin Việt→Anh. Có tiếng lóng, viết tắt, xưng hô (anh/em, sếp/nhân viên), giọng điệu.
- Mỗi model dịch mỗi tin một lần, với cùng lời nhắc mà ZaDark dùng.
- Một AI khác (Claude Opus 5.5) chấm điểm mù: không biết bản dịch nào của model nào. Thang điểm 1 đến 5 (5 là tốt nhất), trung bình của 3 tiêu chí: đúng nghĩa, đúng xưng hô/giọng điệu, tự nhiên.
- "Sai nặng" là số tin bị chấm thấp (sai nghĩa hoặc sai xưng hô rõ ràng), trên 30 tin.
- Tốc độ: thời gian trung vị cho một tin, đo trên MacBook M1 Pro 32 GB.
- Chi phí: US$ cho 1.000 tin nhắn, mỗi tin kèm 10 dòng ngữ cảnh, theo giá niêm yết của từng hãng (12/2026).

## Kết quả

| Model | Điểm (/5) | Sai nặng (/30) | Tốc độ | Chi phí / 1.000 tin | Riêng tư |
|---|---|---|---|---|---|
| GPT-6.3 Astra (OpenAI) | **4,86** | 0 | 3,1 giây | 2,82 US$ | xanh (API key), đỏ (đăng nhập ChatGPT) |
| DeepSeek V4.1 Flash \* | 4,62 | 1 | 1,5 giây | ~0,27 US$ | đỏ |
| Grok 4.7 \* | 4,62 | 0 | 3,2 giây | chưa đo | xanh |
| Claude Sonnet 5.5 | 4,56 | 2 | 2,1 giây | ~1,00 US$ | xanh |
| GPT-6 Luna (OpenAI) | 4,50 | 3 | 2,2 giây | 0,035 US$ | xanh (API key), đỏ (đăng nhập ChatGPT) |
| GPT-5.6 Luna (OpenAI) | 4,32 | 1 | 2,2 giây | ~0,084 US$ | xanh (API key), đỏ (đăng nhập ChatGPT) |
| Mistral Large 4 | 4,31 | 3 | 4,9 giây | ~0,82 US$ | cam |
| Claude Haiku 5.5 | 3,79 | 10 | 2,0 giây | ~0,050 US$ | xanh |
| TranslateGemma 12B (trên máy) | 3,64 | 11 | 2,9 giây | Miễn phí | xanh (không gửi lên mạng) |
| Claude Haiku 4.5 | 3,58 | 10 | 1,7 giây | ~0,46 US$ | xanh |
| Mistral Small † | 3,42 | 13 | 1,6 giây | ~0,054 US$ | cam |
| TranslateGemma 4B (trên máy) | 2,91 | 19 | 0,8 giây | Miễn phí | xanh (không gửi lên mạng) |

- \* Cùng model, nhưng đo qua máy chủ của hãng khác (DeepSeek qua Mistral, Grok qua Kiro). Cùng một model thì ZaDark coi là đã kiểm tra, dù bạn dùng qua hãng nào.
- † Trả lời hay kèm ngoặc kép, JSON hoặc dịch nhầm dòng ngữ cảnh (26/30 tin có bọc thêm). Một phần có thể do công cụ đo. Trong ZaDark ghi "Chưa kiểm chứng tiếng Việt".
- `~` là chi phí ước tính: phần 10 dòng ngữ cảnh chỉ đo thật trên GPT-6.3 Astra và GPT-6 Luna, các model khác cộng thêm cùng số token.
- Chênh nhau dưới khoảng 0,3 điểm là sai số. Nhóm 4,50 đến 4,62 coi như ngang nhau.
- Chưa kiểm tra: Gemini, Groq, MiniMax (chưa có cách truy cập trong lần thử này). OpenRouter dùng lại điểm của cùng model (ví dụ GPT-6 Luna).

## Đọc bảng thế nào

- **Tốt nhất:** GPT-6.3 Astra. Không sai nặng tin nào. Nhưng đắt gấp khoảng 80 lần GPT-6 Luna, vì giá mỗi token cao hơn (số token dùng gần như bằng nhau).
- **Đáng tiền nhất:** GPT-6 Luna. Điểm gần nhóm đầu, rẻ nhất trong các model đám mây.
- **Không gửi tin lên mạng:** TranslateGemma chạy trên máy bạn. 12B tốt hơn 4B nhiều, nhưng cả hai đều kém các model đám mây khoảng 1 điểm, hay nhầm xưng hô.
- **Đăng nhập ChatGPT** không tốn tiền, nhưng dùng vào giới hạn của gói ChatGPT. Theo trang trợ giúp của OpenAI, model mạnh hơn thường dùng hết giới hạn nhanh hơn. OpenAI không công bố con số cho tin dịch ngắn.

## ZaDark chọn sẵn model nào

Chỉ model đã kiểm tra mới được đánh dấu:

- **Khuyên dùng** (chọn sẵn): điểm cao và tốn ít token/tiền.
- **Tốt nhất**: điểm cao nhất, không tính chi phí.

| Cách dùng | Khuyên dùng | Tốt nhất |
|---|---|---|
| Đăng nhập ChatGPT | GPT-6 Luna | GPT-6.3 Astra |
| API key OpenAI | GPT-6 Luna | GPT-6.3 Astra |
| OpenRouter (đăng nhập hoặc API key) | GPT-6 Luna | GPT-6.3 Astra |
| API key Claude | Claude Sonnet 5.5 | |
| API key DeepSeek | DeepSeek V4.1 Flash | |
| API key xAI | Grok 4.7 | |
| API key Mistral | Mistral Large 4 (chậm, khoảng 5 giây) | |
| Trên máy | TranslateGemma 12B (nếu máy đủ mạnh), không thì 4B | |

Các hãng chưa kiểm tra (Gemini, Groq, MiniMax): không có dấu, model ghi "Chưa kiểm chứng tiếng Việt".

## Lỗi chung của mọi model

- Tin sếp nhắn nhân viên: mọi model đều dịch thành "tôi", không đúng giọng.
- "Mai khỏi họp" (mai không cần đến họp): 5 trên 6 model ở lần thử đầu dịch thành "cuộc họp bị hủy".

## Giới hạn của bài thử

- Người chấm là một AI. Có 10 tin để người thật đối chiếu trong [báo cáo kỹ thuật](translate-quality.md#10-cases-to-check-by-eye).
- 30 tin là ít. Bài thử tìm ra model kém tốt hơn là xếp hạng các model tốt.
- Tốc độ đám mây có cộng thêm khoảng 1 giây do công cụ đo. Tốc độ trên máy phụ thuộc máy bạn; ZaDark đo lại trên máy bạn sau khi dùng.
- Giá lấy từ bảng giá niêm yết, có thể đổi.

Chi tiết, bản dịch thật của từng model và cách chạy lại: [docs/translate-quality.md](translate-quality.md).

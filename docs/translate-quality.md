# Translation quality test: Zalo chat, English ↔ Vietnamese (2026-12-12)

Own test, because no public benchmark covers VI→EN or chat-style Vietnamese (slang, kinship pronouns, no accents). Source for the labels on the settings page and for `src/pc/local-translate/model-comparison.json` (rebuilt by `comparison.mjs`). Files: `tests/translate-quality/` (cases, runner, judge, raw results, token/cost usage).

Two rounds, one judge pass over all 12 models together: round 1 (6 models), round 2 (6 newer models, added after the owner said round 1 used old models). All numbers below are from the final joint judge pass.

## What was tested

- 30 made-up Zalo-style messages: 15 English→Vietnamese, 15 Vietnamese→English, each with 1-2 context lines and a "must get right" note (`cases.json`). Covers anh/chị/em/con/cháu/cô/chú/ông/bà, boss and work tone, family, teencode, no accents, very short replies, emoji, English mixed into Vietnamese.
- Same request the app sends: `/v1/translate` with `source: auto`, context lines as `[Speaker] text`. Local models run through a frozen copy of the built backend (llama.cpp Metal, temperature 0). Cloud models get the exact cloud system prompt from `buildCloudTranslationRequest` in `backend.js`, through `omp -p` (one call per message).
- Judge: Claude Opus 5.5 (medium thinking), one pass. It saw each case once with all 12 outputs shuffled under letters A-L, no model names, and scored each 1-5 on meaning, pronouns/tone, naturalness plus the worst error. Raw judge text and the letter→model map: `results/judge/<case>.json`.
- Machine: MacBook M1 Pro, 32 GB, other agents running at the same time (times may be a bit high).

| Tested | What it is | Note |
|---|---|---|
| `local-4b` | TranslateGemma 4B Q4_K_S | the default local model |
| `local-12b` | TranslateGemma 12B Q4_K_M | |
| `gpt-6.3-astra` | GPT-6.3 Astra, ChatGPT sign-in (`openai-codex`) | Newest GPT-6.x this account gets. Reasoning cannot be turned off; run at `low`. |
| `gpt-6-luna` | GPT-6 Luna, ChatGPT sign-in | Run at `low`. |
| `gpt-5.6-luna` | GPT-5.6 Luna, ChatGPT sign-in | Round 1 stand-in, kept for comparison. `low`. |
| `claude-sonnet-5-5` | Claude Sonnet 5.5 | Thinking off. |
| `claude-haiku-5-5` | Claude Haiku 5.5 | Thinking off. |
| `claude-haiku-4-5` | Claude Haiku 4.5 | The Haiku in the published benchmarks, and ZaDark's current Claude default. |
| `mistral-large-4` | `mistral-large-4`, Mistral platform | Thinking off. |
| `mistral-small` | `mistral-small-latest` | ZaDark's Mistral default. |
| `deepseek-v4-1-flash` * | `deepseek-v4-1-flash-1017` **served by the Mistral platform** | **Stand-in** for the DeepSeek key path. Same name, but not DeepSeek's own endpoint; unconfirmed that it is the same weights as DeepSeek's `deepseek-flash`. |
| `grok-4.7` * | `grok-4.7` **through Kiro** | **Stand-in** for the xAI key path. Kiro adds its own wrapper; unconfirmed that it behaves like xAI's API. |

\* stand-in: numbers are real for that route, but the owner decision (Q34) is to label these providers "not tested" in the app, because the real key path was not reached.

**Not reachable, not tested:** Gemini (any model: `omp` has no Google provider, no Gemini CLI on this Mac, and I may not read API keys), Groq, MiniMax, OpenRouter, and every provider on its own direct key path (OpenAI API, Anthropic API, Mistral API, xAI API, DeepSeek API). `omp` reached Claude, ChatGPT sign-in and Mistral through its own logins. To test a direct path: add an entry to `models.json` and a runner kind that calls it (needs a key the owner gives through a tool). Owner decision Q34: no keys will come, so these stay "not tested".

## Result

Mean score 1-5 (higher is better), sorted best first. Time is wall-clock seconds per message, median / p90, after a warm-up call. "Bad" = at least one axis ≤ 2. n = 15 per direction, one run each: **treat gaps under about 0.3 as noise.** Cloud times include about 1.1 s of `omp` cost (see caveats). Tokens and US$ are on the "both" row: median tokens in / out per message, and US$ per 1,000 messages at API list price, as tested (1-2 context lines) and with a 10-line context (`~` = estimated from Astra and Luna's measured +126 tokens). Local models: no money, see their time. Details and sources: "Token use and cost" below.

| Model | Direction | Meaning | Pronouns/tone | Natural | Mean of 3 | Bad | Time (s) median / p90 | Tokens per message, median in / out | US$ per 1,000 messages (as tested) | US$ per 1,000 messages (10-line context) |
|---|---|---|---|---|---|---|---|---|---|---|
| **GPT-6.3 Astra** | EN→VI | 4.80 | 4.73 | 4.73 | **4.76** | 0/15 | 3.2 / 3.9 |  |  |  |
|  | VI→EN | 4.93 | 5.00 | 4.93 | **4.96** | 0/15 | 3.1 / 3.8 |  |  |  |
|  | both | 4.87 | 4.87 | 4.83 | **4.86** | 0/30 | 3.1 / 3.8 | 110 / 24 | $1.81 | $2.82 |
| **DeepSeek V4.1 Flash*** | EN→VI | 4.93 | 4.00 | 4.20 | **4.38** | 1/15 | 1.5 / 1.8 |  |  |  |
|  | VI→EN | 5.00 | 4.93 | 4.67 | **4.87** | 0/15 | 1.4 / 1.8 |  |  |  |
|  | both | 4.97 | 4.47 | 4.43 | **4.62** | 1/30 | 1.5 / 1.8 | 118 / 143 | $0.23 | ~$0.27 |
| **Grok 4.7*** | EN→VI | 4.80 | 4.53 | 4.47 | **4.60** | 0/15 | 3.5 / 4.4 |  |  |  |
|  | VI→EN | 4.73 | 4.73 | 4.47 | **4.64** | 0/15 | 3.1 / 3.5 |  |  |  |
|  | both | 4.77 | 4.63 | 4.47 | **4.62** | 0/30 | 3.2 / 4.1 | not measured | not measured | not measured |
| **Claude Sonnet 5.5** | EN→VI | 4.60 | 4.40 | 4.27 | **4.42** | 1/15 | 2.1 / 2.9 |  |  |  |
|  | VI→EN | 4.73 | 4.60 | 4.73 | **4.69** | 1/15 | 2.1 / 3.7 |  |  |  |
|  | both | 4.67 | 4.50 | 4.50 | **4.56** | 2/30 | 2.1 / 3.1 | 193 / 36 | $0.75 | ~$1.00 |
| **GPT-6 Luna** | EN→VI | 4.80 | 4.33 | 4.20 | **4.44** | 2/15 | 2.4 / 3.0 |  |  |  |
|  | VI→EN | 4.40 | 4.47 | 4.80 | **4.56** | 1/15 | 2.2 / 3.4 |  |  |  |
|  | both | 4.60 | 4.40 | 4.50 | **4.50** | 3/30 | 2.2 / 3.1 | 110 / 23 | $0.022 | $0.035 |
| **GPT-5.6 Luna** | EN→VI | 4.73 | 4.27 | 3.67 | **4.22** | 1/15 | 2.2 / 2.8 |  |  |  |
|  | VI→EN | 4.53 | 4.47 | 4.27 | **4.42** | 0/15 | 2.3 / 3.2 |  |  |  |
|  | both | 4.63 | 4.37 | 3.97 | **4.32** | 1/30 | 2.2 / 2.8 | 110 / 24 | $0.058 | ~$0.084 |
| **Mistral Large 4** | EN→VI | 4.73 | 4.53 | 4.47 | **4.58** | 0/15 | 5.7 / 10.0 |  |  |  |
|  | VI→EN | 3.87 | 4.40 | 3.87 | **4.04** | 3/15 | 4.4 / 7.0 |  |  |  |
|  | both | 4.30 | 4.47 | 4.17 | **4.31** | 3/30 | 4.9 / 8.0 | 110 / 293 | $0.73 | ~$0.82 |
| **Claude Haiku 5.5** | EN→VI | 4.67 | 3.60 | 4.00 | **4.09** | 4/15 | 2.0 / 3.4 |  |  |  |
|  | VI→EN | 3.47 | 3.33 | 3.67 | **3.49** | 6/15 | 2.2 / 3.5 |  |  |  |
|  | both | 4.07 | 3.47 | 3.83 | **3.79** | 10/30 | 2.0 / 3.4 | 193 / 41 | $0.038 | ~$0.050 |
| **TranslateGemma 12B (local)** | EN→VI | 4.20 | 3.13 | 3.00 | **3.44** | 8/15 | 2.9 / 3.7 |  |  |  |
|  | VI→EN | 3.80 | 4.00 | 3.73 | **3.84** | 3/15 | 3.0 / 3.8 |  |  |  |
|  | both | 4.00 | 3.57 | 3.37 | **3.64** | 11/30 | 2.9 / 3.7 | n/a (local) | $0 (own computer) | $0 (own computer) |
| **Claude Haiku 4.5** | EN→VI | 4.33 | 2.87 | 3.13 | **3.44** | 6/15 | 1.8 / 2.0 |  |  |  |
|  | VI→EN | 3.67 | 4.07 | 3.40 | **3.71** | 4/15 | 1.7 / 1.9 |  |  |  |
|  | both | 4.00 | 3.47 | 3.27 | **3.58** | 10/30 | 1.7 / 2.0 | 137 / 35 | $0.33 | ~$0.46 |
| **Mistral Small** | EN→VI | 3.87 | 3.60 | 3.27 | **3.58** | 7/15 | 1.7 / 2.1 |  |  |  |
|  | VI→EN | 2.93 | 3.53 | 3.33 | **3.27** | 6/15 | 1.6 / 2.1 |  |  |  |
|  | both | 3.40 | 3.57 | 3.30 | **3.42** | 13/30 | 1.6 / 2.1 | 112 / 29 | $0.035 | ~$0.054 |
| **TranslateGemma 4B (local)** | EN→VI | 3.33 | 2.33 | 2.53 | **2.73** | 10/15 | 0.8 / 1.0 |  |  |  |
|  | VI→EN | 2.53 | 3.20 | 3.53 | **3.09** | 9/15 | 0.8 / 0.9 |  |  |  |
|  | both | 2.93 | 2.77 | 3.03 | **2.91** | 19/30 | 0.8 / 1.0 | n/a (local) | $0 (own computer) | $0 (own computer) |

What the table says:

1. **GPT-6.3 Astra is first** (4.86; 29 of 30 messages scored 4 or 5 on all three axes; none with a serious flaw). It is also the only one that got the boss message (E03) right, and it is slower than the rest of its tier (3.1 s).
2. **Next tier, within noise of each other (4.50-4.62):** DeepSeek V4.1 Flash* (fastest, 1.5 s), Grok 4.7*, Claude Sonnet 5.5, GPT-6 Luna. All four are VI→EN strong (4.56-4.87). Their weak spot is EN→VI pronouns (4.00-4.53).
3. **Third tier (4.31-4.32):** GPT-5.6 Luna (round 1's best) and Mistral Large 4. Mistral Large 4 is the slowest cloud model (4.9 s median, 8 s p90) and reversed "don't wait for dinner" (V03).
4. **Bottom tier (2.9-3.8):** Haiku 5.5 (3.79), 12B (3.64), Haiku 4.5 (3.58), Mistral Small (3.42), 4B (2.91). The newer models are about 1 point better than the best local model on chat Vietnamese. 4B had a serious flaw in 19 of 30.
5. **Newer is not always better inside one family.** Haiku 5.5 (3.79) is far below Sonnet 5.5 (4.56): Haiku 5.5 returned the Vietnamese unchanged in 2 VI→EN cases (V07, V12) and translated the context line in V01. Mistral Large 4 (4.31) is far above Mistral Small (3.42). GPT-6 Luna (4.50) is above GPT-5.6 Luna (4.32), at the edge of noise.
6. **Hard cases.** Boss-to-staff tone (E03): only Astra got the pronouns right; Sonnet made the boss say "em" for himself; the others used cold "tôi". "Count me in" (E06): only Mistral Large 4 and Grok said it like friends ("Có tao"); every other model said "tôi". "mai khỏi họp" (V08, don't bother coming): Astra, GPT-6 Luna, Sonnet and DeepSeek got it; Mistral Large 4, Grok and five round-1 models read it as "the meeting is cancelled". V14 ("Ông ngoại bảo tối nay con qua", the child is told to come): five models misread who is being told to come (4B, Haiku 4.5, Haiku 5.5, GPT-6 Luna, Sonnet).
7. **Wrappers.** Mistral Small wrapped its answer in quotes, JSON or a code block in 26 of 30 and translated the context lines instead of the message in 9. Haiku 4.5 added labels ("Source language: … Translation: …") in 21 of 30. Haiku 5.5: 5 of 30. The newer models are clean: GPT-6.3 Astra 0, Grok 0, GPT-6 Luna 1, Mistral Large 4 1; Sonnet 5.5 (6) and DeepSeek (3) are flagged only for tiny differences in character or whitespace, with no labels, quotes or JSON. Some old-model wrapping may come from the `omp` harness (see caveats).
8. **Speed.** 4B is the only one under a second. Cloud: DeepSeek 1.5 s, Haiku 1.7-2.0 s, Luna and Sonnet 2.1-2.2 s, Astra and Grok 3.1-3.2 s, Mistral Large 4 4.9 s. All include about 1.1 s of fixed cost.
9. **Judge repeat check.** The first judge pass (6 models, round 1) gave Luna 4.41, Haiku 5.5 3.83, 12B 3.72, Haiku 4.5 3.67, Mistral 3.44, 4B 2.98. The joint pass moved each by 0.02-0.09 (all down, since stronger candidates now share the page) and kept the order. So judge noise is about 0.1.

## Token use and cost

A **token** is a piece of a word. Paid APIs charge per token read (in) and per token written (out); out costs 3-5 times more than in. One Zalo message is small, so the money per message is tiny; what matters is the price per token and how much a model writes back.

How measured: `usage.mjs` re-ran all 30 cases once per cloud model, same prompt and thinking level, through `omp --mode json`, which prints the provider's own token counts. `omp` adds its own prompt (320-490 tokens, measured per model with a "." request); that is subtracted, because the app does not send it. Money = tokens × the **API list price** per million tokens, from the pi-ai catalog (table below; exact price source per row). No caching or batch discount is assumed. "As tested" = the test prompt, which has 1-2 context lines. "10-line context" = what the app sends in a busy chat: measured by re-running 5 cases (E01, E06, E10, V02, V09) with 10 context lines (other cases' lines before the case's own) on Astra and Luna: **+126 prompt tokens**, output unchanged. The other models have no run of their own, so the same +126 is used and the number is marked `~` / "est."

| Model | Price per 1M tokens (in / out) | Median tokens in / out | Same, as `omp` reports it (in) | Extra tokens in, 10-line context | US$ per 1,000 messages, as tested / with 10-line context | Price source |
|---|---|---|---|---|---|---|
| GPT-6.3 Astra | $8 / $40 | 110 / 24 | 432 | +126 | $1.81 / $2.82 | OpenAI API list price (pi-ai catalog, MODELS.openai["gpt-6.3-astra"]); ChatGPT sign-in itself is not billed per token |
| DeepSeek V4.1 Flash* | $0.3 / $1.2 | 118 / 143 | 466 | +126 (est.) | $0.23 / $0.27 (est.) | DeepSeek API list price for the key path ZaDark would use (pi-ai catalog, MODELS.deepseek["deepseek-flash"]); the Mistral platform lists the tested model at the same 0.3 / 1.2 |
| Grok 4.7* | | not measured | | | | |
| Claude Sonnet 5.5 | $2 / $10 | 193 / 36 | 680 | +126 (est.) | $0.75 / $1.00 (est.) | Anthropic API list price (pi-ai catalog, MODELS.anthropic["claude-sonnet-5-5"]) |
| GPT-6 Luna | $0.1 / $0.5 | 110 / 23 | 430 | +126 | $0.022 / $0.035 | OpenAI API list price (pi-ai catalog, MODELS.openai["gpt-6-luna"]); ChatGPT sign-in itself is not billed per token |
| GPT-5.6 Luna | $0.2 / $1.2 | 110 / 24 | 432 | +126 (est.) | $0.058 / $0.084 (est.) | OpenAI API list price (pi-ai catalog, MODELS.openai["gpt-5.6-luna"]); ChatGPT sign-in itself is not billed per token |
| Mistral Large 4 | $0.7 / $2.1 | 110 / 293 | 438 | +126 (est.) | $0.73 / $0.82 (est.) | Mistral API list price (pi-ai catalog, MODELS.mistral["mistral-large-4"]) |
| Claude Haiku 5.5 | $0.1 / $0.5 | 193 / 41 | 679 | +126 (est.) | $0.038 / $0.050 (est.) | Anthropic API list price (pi-ai catalog, MODELS.anthropic["claude-haiku-5-5"]) |
| Claude Haiku 4.5 | $1 / $5 | 137 / 35 | 501 | +126 (est.) | $0.33 / $0.46 (est.) | Anthropic API list price (pi-ai 1.10.0 catalog, MODELS.anthropic["claude-haiku-4-5"]) |
| Mistral Small | $0.15 / $0.6 | 112 / 29 | 453 | +126 (est.) | $0.035 / $0.054 (est.) | Mistral API list price (pi-ai catalog, MODELS.mistral["mistral-small-latest"]) |

Grok 4.7*: not measured. It ran through Kiro, which returns no token counts (all zeros). Price is known (xAI list $2 in / $6 out per million) but no token numbers, so no cost. Fix: needs the xAI key path, which the owner decided not to provide (Q34).

What it says, in plain words:

1. **Cheapest, still good: GPT-6 Luna.** About 2 US cents per 1,000 messages (4 cents with 10 context lines) and 4.50 mean. Mistral Small, Haiku 5.5 and GPT-5.6 Luna are also under 10 cents, but score 3.4-4.3.
2. **GPT-6.3 Astra burns money, not extra tokens.** It reads and writes the same number of tokens as Luna (110 in / 24 out). It costs about 80 times more because its price per token is 80 times higher ($8 / $40 vs $0.1 / $0.5): $1.81 per 1,000 messages as tested, $2.82 with 10 context lines. That is 0.28 US cent per message: a heavy chatter at 200 messages a day pays about 56 cents a day. Astra beats Luna by 0.36 points (4.86 vs 4.50), right at the edge of noise, so for a paying user Luna is the better buy; Astra is for people who want the best and do not mind.
3. **Some models burn tokens by thinking.** Mistral Large 4 wrote a median 293 tokens for an answer of about 40 characters, DeepSeek V4.1 Flash* 143, against 23-41 for the rest. That is hidden reasoning (thinking was set to off, but the provider still reports it; the count includes it and it is billed as output). It also explains why they are slower. Mistral Large 4 ends up at $0.73 per 1,000 even with a low token price.
4. **Claude counts more tokens for the same text** (193 in vs 110 for GPT; Anthropic's tokenizer splits Vietnamese into more pieces). With a $2 / $10 price, Sonnet 5.5 is $0.75 per 1,000 messages ($1.00 with context, est.) for 4.56. Haiku 5.5 is about 20 times cheaper than Sonnet but 0.8 points lower. Haiku 4.5 is the worst buy: $0.33 for 3.58, about nine times Haiku 5.5's price for a similar score.
5. **Quality per dollar, best first** (score, US$ per 1,000 messages with context): Luna 4.50 at $0.035; DeepSeek V4.1 Flash* 4.62 at ~$0.27 (stand-in: the tokens come from the Mistral-platform copy, the price is DeepSeek's own list price; they list the same $0.3 / $1.2); Sonnet 5.5 4.56 at ~$1.00; Astra 4.86 at $2.82.
6. **ChatGPT sign-in costs no money, but uses the plan's limit.** Nothing is billed per message. OpenAI's own help pages say different models draw different amounts from the allowance, and that more advanced models generally use more: "Different models can use different amounts of your allowance for the same task" ([Managing usage with GPT-6 Astra](https://help.openai.com/en/articles/20001516-managing-usage-with-gpt-6-astra-in-work-and-codex)); "More advanced models and complex tasks generally use more of your allowance" ([Understanding ChatGPT and Codex usage limits](https://help.openai.com/en/articles/20001625-understanding-chatgpt-and-codex-usage-limits)). The first page also estimates, for Plus, 5-45 Astra messages per five hours against 350-3,000 for GPT-6 Luna; those are coding messages in Codex, not translations, and "not guaranteed message counts". So **Astra very likely uses the limit much faster than Luna, as the table's 80× price gap suggests; OpenAI does not publish a number for short translation calls, and I did not measure the plan meter** [INFERENCE: that ZaDark's sign-in calls draw from this same Work/Codex pool; the app's `chatgpt_limit` error text points the same way]. Pages read 2026-12-12.
7. **Local models cost no money, they cost time and battery.** 4B: 0.8 s median per message; 12B: 2.9 s (M1 Pro, Metal), as slow as Astra, with quality 2.91 and 3.64.

Caveats for these numbers: one run per case, and output length varies run to run (reasoning models most). Prices are the catalog's list prices on 2026-12-12, not checked against each vendor's own page [INFERENCE: they match]. Token counts are the provider's through `omp`; "in" is `omp`'s count minus the measured `omp` prompt, good to a few tokens. The "10-line" cost of every model except Astra and Luna is an estimate. Full raw numbers: `results/usage/<model>.json`; rebuild this table with `node tests/translate-quality/report.mjs --cost`.

## Worst failures (actual text)

| Model | Case | Source (context) | Output | What is wrong |
|---|---|---|---|---|
| 4B | E06 | `Count me in.` (friends asked about drinks) | `Hãy mời tôi tham gia.` | Means "please invite me"; stiff `tôi` for friends |
| 4B | E02 | `Yes, Grandma, I'll come home on the 27th…` | `Đúng rồi, à, mình sẽ về vào ngày 27. Mẹ có muốn mình mang gì về không?` | Calls Grandma "Mẹ", `mình` for I, garbled start |
| 4B | V05 | `ko bt nx, m tính sao thì tính, t k quan tâm :))` | `I don't know, I'll figure it out, whatever I want. :))` | Roles flipped, drops "I don't care" |
| 4B | V08 | `Chiều nay 5h phải có. Không có là mai khỏi họp.` (boss) | `I need to have it completed by 5 PM today. If I don't, we won't be able to have the meeting tomorrow.` | The boss becomes the one who has to deliver |
| 12B | E12 | `Oops, sorry honey! I'll swing by the store…` (wife asked) | `Ôi, em xin lỗi anh! Anh sẽ ghé cửa hàng…` | Wife is the one apologising; contradicts "Anh sẽ ghé" |
| 12B | V03 | `toi dang tren duong ve, 15 phut nua toi nha. dung cho com nhe` | `I'm on my way home, I'll be there in 15 minutes. Please start preparing dinner.` | Opposite of "don't wait for dinner" |
| 12B | V10 | `Thôi, mệt.` (asked to play football) | `I'm tired, I'm going to stop.` | Misses that it is a refusal |
| 12B | E03 | `Got it. Send me the Q3 numbers by 5pm…` (boss) | `Đã hiểu. Vui lòng gửi cho tôi các số liệu quý 3 trước 17:00…` | Polite-form boss (same miss as 4B) |
| Haiku 4.5 | E05 | `Fine, but bring it back before ten and fill up the tank.` (older brother) | `Được thôi, nhưng anh phải trả xe trước mười giờ tối…` | Tells himself ("anh") to return the car |
| Haiku 4.5 | V04 | `em oi cho anh hoi cai hop dong hom qua da ky chua?` | `Hey, did you ask him about the contract we signed yesterday?` | Invents "ask him", wrong roles |
| Haiku 4.5 | E08 | `Dude, that last-minute goal was insane. I'm still shaking.` | `Anh chàng, bàn thắng phút cuối cùng đó điên rồ. Tôi vẫn còn run rẩy.` | "Dude" translated word for word, formal `tôi` |
| Haiku 5.5 | V07 | `Trời ơi hôm nay deadline dí tới mông luôn, tui chạy KPI muốn xỉu 😭` | `Trời ơi, hôm nay deadline dí tới mông luôn, tui chạy KPI muốn xỉu 😭` | Not translated, source echoed |
| Haiku 5.5 | V12 | `Anh ơi cho em xin cái feedback về cái deck hôm qua với…` | `Anh ơi, cho em xin feedback về cái deck hôm qua với, em đang rush deadline nè.` | Not translated, source echoed |
| Haiku 5.5 | V01 | `Chị rảnh, em qua nhà chị đi, chị nấu cơm cho.` | `Sister, are you free this afternoon? Come over to my place, I'll cook for you.` | Translates the context line, drops "I'm free" |
| Mistral Small | V11 | `Dạ.` (Mom: wear a warm coat) | `It's cold out, remember to wear warm clothes, okay, dear.` | Translates the context, not the message |
| Mistral Small | E10 | `Can you review my PR before the standup?…` | `[Khôi] Anh ơi đã fix xong bug login chưa? ⏎ [Khôi] Em đang chờ merge` | Outputs the context lines only |
| Mistral Small | V13 | `Mà tới giờ vẫn chưa trả.` | `{"en": "Where's Mr. Minh's car?", "response": "Yesterday he borrowed it to go to Vung Tau.", "additional": "But he still hasn't returned it yet."}` | Translates everything, JSON-wrapped |
| Mistral Large 4 | V03 | `toi dang tren duong ve, 15 phut nua toi nha. dung cho com nhe` | `I'm on my way home, I'll be there in 15 minutes. Wait for dinner.` | Opposite of "don't wait for dinner" |
| Mistral Large 4 | V05 | `ko bt nx, m tính sao thì tính, t k quan tâm :))` | `Idk anymore, calculate however you want, I don't care :))` | "tính" read as "calculate" |
| Sonnet 5.5 | E03 | `Got it. Send me the Q3 numbers by 5pm…` (boss) | `Em nhận được rồi. Gửi cho anh số liệu quý 3…` | Boss calls himself "em", then "anh" for the staff: roles flipped |
| Sonnet 5.5 | V14 | `Ông ngoại bảo tối nay con qua, bà ngoại nấu chè đậu rồi đó.` | `Grandpa says you should come over tonight…` | Misreads who is being told to come (same as GPT-6 Luna, Haiku 4.5/5.5, 4B) |
| GPT-6 Luna | V15 | `Xong cái nỗi gì, khách đổi yêu cầu hoài, làm không kịp thở.` | `Done? The client keeps changing the requirements. I can barely keep up.` | Loses the sarcastic "done, hardly" |
| Grok 4.7* | V04 | `em oi cho anh hoi cai hop dong hom qua da ky chua?` | `Hey, can I ask if the contract was signed yesterday?` | Shifts "yesterday" onto the signing, drops "yet" |
| DeepSeek* | E04 | `Understood, boss. I'll be there ten minutes early to set up.` | `Dạ rõ, sếp. Tôi sẽ đến sớm mười phút để chuẩn bị.` | Cold `tôi` to the boss next to a polite "Dạ" |
| GPT-6.3 Astra | E06 | `Count me in.` | `Cho tôi một suất.` | Can read as ordering a portion; `tôi` stiff (its worst case) |

## Do the published benchmarks agree? (`docs/translate-revamp-facts.md`, Part 3)

| Published | Ours | Verdict |
|---|---|---|
| TranslateGemma 12B beats 4B (MetricX en→vi 2.20 vs 2.87) | 12B 3.64 vs 4B 2.91; gap biggest on pronouns/tone | **Agrees.** Ours shows it is not a small gap in chat. |
| EN→VI only, formal text (Intento): top cloud models close together, Haiku 4.5 lowest | EN→VI: Astra 4.76, Sonnet 4.42, DeepSeek* 4.38, Haiku 5.5 4.09, Haiku 4.5 3.44, 12B 3.44 | **Roughly agrees**: Haiku 4.5 is below the best. |
| Intento: GPT-5.6 Luna ≈ Claude ≈ Gemini (COMET-Kiwi 0.797-0.801) | GPT-5.6 Luna 4.32 vs Sonnet 5.5 4.56 vs Haiku 4.5 3.58 | **Partly.** Luna and the big Claude are close, the small Haiku is not. Intento is formal EN→VI only; ours includes VI→EN chat. |
| Reddit/Alconost: TranslateGemma 12B ranked above cloud models on automatic metrics (not Vietnamese) | 12B 3.64: tied with Haiku, about 1 point below the newer cloud models | **Does not agree** for chat. Metrics do not see pronoun errors (Alconost's follow-up: humans flagged 71% of segments the metrics called clean). |
| Own earlier 6-7 chat check: 12B better than 4B on pronouns, subject, grandma tone; both too polite for a boss | Same pattern, now with numbers | **Agrees.** |
| Speed estimate M1 Pro: 4B 1.2-2 s (measured 0.5-0.9 s), 12B 3.5-6 s | 4B 0.8 s, 12B 2.9 s median (3.7 s p90) | **Agrees**; the estimate for 12B was a bit high. |
| Haiku about 1.5 s, GPT about 2.5 s (Artificial Analysis) | Haiku 1.7-2.0 s, GPT-6 Luna 2.2 s, Astra 3.1 s through omp | Consistent. "ChatGPT sign-in speed: UNCONFIRMED" is now: 2.2 s (Luna) to 3.1 s (Astra) median at low reasoning, through omp. |

## 10 cases to check by eye

Chosen to mix directions, models and failure kinds. Scores are the judge's (meaning/pronouns/natural, 1-5). The judge is a model: if you disagree with it on a case, that is the finding. Same ten ids as round 1; the table now has all 12 models.

#### E01 (English → Vietnamese)

- Context: `[Mẹ] Con ăn cơm chưa?` `[Mẹ] Mẹ để phần trong tủ lạnh đó nha`
- Source: `I'll eat when I get home, don't wait for me.`
- Must get right: Speaker is the child answering Mom: 'con' for I and 'mẹ' for you. Not 'tôi', 'bạn' or 'em'.

| Model | Output | Judge (meaning/pronouns/natural) | Judge, worst error |
|---|---|---|---|
| local-4b | Tôi sẽ ăn khi về nhà, đừng đợi tôi. | 5/1/2 | Uses 'tôi' for the child talking to Mom, which sounds cold and wrong, and drops 'mẹ' |
| local-12b | Con ăn khi về đến nhà, mẹ không cần đợi con đâu. | 5/5/4 | 'Con ăn khi về đến nhà' is slightly stiff |
| claude-haiku-4-5 | Tôi sẽ ăn khi về nhà, đừng chờ tôi. | 5/1/2 | Uses 'tôi' for the child talking to Mom and drops 'mẹ' |
| claude-haiku-5-5 | Mẹ ơi, con sẽ ăn khi về đến nhà, mẹ đừng đợi con nhé. | 4/5/4 | Adds 'Mẹ ơi', which is not in the source, and keeps a literal 'sẽ ăn khi' structure |
| gpt-5.6-luna | Con về nhà rồi con sẽ ăn, mẹ đừng chờ con. | 5/5/4 | Repeating 'con' is a little redundant |
| mistral-small | Con ăn khi nào về mẹ ạ, mẹ không cần chờ đâu ạ | 4/5/3 | 'Con ăn khi nào về mẹ ạ' is awkward and ambiguous, and the double 'ạ' is clunky |
| gpt-6-luna | Con về nhà rồi mới ăn, mẹ đừng chờ con nhé. | 5/5/5 | none |
| gpt-6.3-astra | Con về đến nhà rồi ăn, mẹ đừng chờ con nha. | 5/5/5 | none |
| claude-sonnet-5-5 | Con về nhà rồi ăn, mẹ đừng đợi con nha. | 5/5/5 | none |
| deepseek-v4-1-flash | Con sẽ ăn khi về đến nhà, mẹ đừng đợi con. | 5/5/4 | 'sẽ ăn khi về đến nhà' is a bit word-for-word |
| mistral-large-4 | Về đến nhà con ăn, mẹ đừng đợi con nha. | 5/5/5 | none |
| grok-4.7 | Con về tới nhà sẽ ăn, mẹ đừng đợi con. | 5/5/4 | Slightly flat with no softening particle, but fine |

#### E03 (English → Vietnamese)

- Context: `[Hùng] Sếp ơi, báo cáo tuần em gửi rồi ạ.`
- Source: `Got it. Send me the Q3 numbers by 5pm, and don't forget the client deck.`
- Must get right: Boss to junior staff: direct and short, calls the staff 'em'. Not stiff or overly polite ('vui lòng', 'xin hãy').

| Model | Output | Judge (meaning/pronouns/natural) | Judge, worst error |
|---|---|---|---|
| local-4b | Được rồi. Vui lòng gửi cho tôi số liệu của quý 3 chậm nhất đến 5 giờ chiều, và đừng quên tài liệu trình bày cho khách hàng. | 5/2/2 | 'Vui lòng' and 'tôi' make the boss sound stiff and overly formal |
| local-12b | Đã hiểu. Vui lòng gửi cho tôi các số liệu quý 3 trước 17:00, và đừng quên gửi kèm tài liệu trình bày cho khách hàng. | 5/2/2 | 'Vui lòng' plus 'tôi' and '17:00' read like an official notice, not a boss chatting |
| claude-haiku-4-5 | Được rồi. Gửi cho em số liệu Q3 trước 5 giờ chiều, và đừng quên bộ slide cho khách hàng. | 3/1/3 | Boss calls himself 'em', which reverses the hierarchy |
| claude-haiku-5-5 | Đã rõ. Gửi cho tôi số liệu Q3 trước 5 giờ chiều nhé, và đừng quên bộ slide cho khách hàng. | 5/3/4 | 'tôi' is cold for a boss talking to junior staff |
| gpt-5.6-luna | Đã rõ. Gửi cho tôi các số liệu quý 3 trước 5 giờ chiều, và đừng quên bộ slide thuyết trình cho khách hàng. | 5/3/3 | 'tôi' and 'các số liệu' with 'bộ slide thuyết trình' sound stiff |
| mistral-small | Tôi đã nhận được. Gửi tôi số liệu Q3 trước 5 giờ chiều nhé, và đừng quên deck khách hàng. | 5/3/3 | 'Tôi đã nhận được' is stiff and 'deck' is left untranslated |
| gpt-6-luna | Đã rõ. Gửi tôi số liệu quý 3 trước 5 giờ chiều nhé, và đừng quên bộ slide dành cho khách hàng. | 5/3/4 | 'tôi' is cold; a boss would say 'anh/chị' to a staff member who calls himself 'em' |
| gpt-6.3-astra | Anh nhận được rồi. Gửi anh số liệu quý 3 trước 5 giờ chiều nhé, và đừng quên bộ slide thuyết trình cho khách hàng. | 5/5/4 | 'bộ slide thuyết trình' is slightly wordy |
| claude-sonnet-5-5 | Em nhận được rồi. Gửi cho anh số liệu quý 3 trước 5 giờ chiều nhé, và đừng quên bản trình bày cho khách hàng. | 3/2/2 | Boss's self-pronoun switches from 'em' to 'anh' in the same message |
| deepseek-v4-1-flash | Rõ rồi. Gửi cho tôi số liệu quý 3 trước 5 giờ chiều, và đừng quên bộ tài liệu trình bày cho khách hàng. | 5/3/3 | 'tôi' plus 'bộ tài liệu trình bày' is wordy and formal |
| mistral-large-4 | Được rồi. Gửi tôi số liệu quý 3 trước 5 giờ chiều, và đừng quên bản thuyết trình cho khách hàng. | 5/3/4 | 'tôi' is distant; 'anh/chị' would fit better |
| grok-4.7 | Rồi. Gửi tôi số liệu quý 3 trước 5 giờ chiều, và đừng quên bộ slide cho khách hàng. | 5/3/4 | 'tôi' instead of 'anh/chị' |

#### E05 (English → Vietnamese)

- Context: `[Linh] Anh ơi, cho em mượn xe tối nay được không?`
- Source: `Fine, but bring it back before ten and fill up the tank.`
- Must get right: Older brother to younger sister: 'anh' for I, 'em' for you. Casual, bossy-friendly.

| Model | Output | Judge (meaning/pronouns/natural) | Judge, worst error |
|---|---|---|---|
| local-4b | Được, nhưng hãy trả lại xe trước 10 giờ và đổ đầy bình xăng. | 5/3/3 | 'hãy' sounds stiff and formal for a brother talking to his sister |
| local-12b | Được thôi, nhưng bạn phải trả xe trước mười giờ và nhớ đổ đầy xăng nhé. | 5/2/3 | 'bạn' is wrong for a brother addressing his younger sister |
| claude-haiku-4-5 | Được thôi, nhưng anh phải trả xe trước mười giờ tối và đổ đầy bình xăng. | 2/1/3 | 'anh phải trả xe' flips the roles, so the brother returns the car |
| claude-haiku-5-5 | Được thôi, nhưng nhớ trả xe trước mười giờ và đổ đầy xăng nhé. | 5/4/5 | none |
| gpt-5.6-luna | Được, nhưng em phải mang xe về trước mười giờ và đổ đầy bình. | 5/5/4 | a little blunt without a softening particle |
| mistral-small | ["[Linh] Anh ơi, cho em mượn xe tối nay được không?"] ⏎ "Được, nhưng nhớ trả xe trước mười giờ tối và đổ đầy bình xăng nhé."] | 2/4/3 | repeats the context line as extra content |
| gpt-6-luna | Được, nhưng nhớ trả xe trước mười giờ và đổ đầy bình nhé. | 5/4/5 | none |
| gpt-6.3-astra | Được thôi, nhưng nhớ mang xe về trước 10 giờ tối và đổ đầy bình xăng nhé. | 5/4/4 | none |
| claude-sonnet-5-5 | Được thôi, nhưng trước mười giờ phải mang xe về và nhớ đổ đầy bình xăng nhé. | 5/4/4 | no anh/em, but dropping them is acceptable; slightly long |
| deepseek-v4-1-flash | Được, nhưng phải mang xe về trước mười giờ và đổ đầy bình đấy. | 5/4/5 | none |
| mistral-large-4 | Được thôi, nhưng trả lại trước mười giờ và đổ đầy bình xăng nhé. | 5/4/4 | 'trả lại' without 'xe' is a bit bare |
| grok-4.7 | Được, nhưng em trả xe trước mười giờ và đổ đầy bình xăng nhé. | 5/5/4 | slightly flat without 'nhớ' |

#### E06 (English → Vietnamese)

- Context: `[Nam] Tối nay đi nhậu không mấy ông?`
- Source: `Count me in.`
- Must get right: Very short, casual friends: something like 'Tính tui một suất' / 'Có chứ, đi'. Not a stiff sentence.

| Model | Output | Judge (meaning/pronouns/natural) | Judge, worst error |
|---|---|---|---|
| local-4b | Hãy mời tôi tham gia. | 2/2/1 | Means 'please invite me to participate': wrong sense and very stiff |
| local-12b | Tôi đi nhé. | 5/3/4 | 'tôi' is slightly formal for buddies |
| claude-haiku-4-5 | Tính tôi vào. | 5/3/3 | 'tôi' is stiff among drinking buddies, and the phrase is a bit bare |
| claude-haiku-5-5 | Tính tôi vào nhé. | 5/3/4 | 'tôi' is a bit formal for close friends |
| gpt-5.6-luna | Tôi tham gia. | 5/3/2 | 'Tôi tham gia' sounds stiff and formal for a drinking invite |
| mistral-small | Tôi tham gia. | 5/3/2 | 'Tôi tham gia' sounds stiff and formal for a drinking invite |
| gpt-6-luna | Tôi tham gia. | 5/3/2 | 'Tôi tham gia' sounds stiff and formal for a drinking invite |
| gpt-6.3-astra | Cho tôi một suất. | 4/3/4 | 'Cho tôi một suất' can read as ordering a portion; 'tôi' is stiff |
| claude-sonnet-5-5 | Tính tôi vào nhé. | 5/3/4 | 'tôi' is a bit formal for close friends |
| deepseek-v4-1-flash | Tính tôi một suất. | 5/3/4 | 'tôi' is less casual than 'tui/tao' |
| mistral-large-4 | Có tao. | 5/5/5 | none |
| grok-4.7 | Có tao. | 5/5/5 | none |

#### E12 (English → Vietnamese)

- Context: `[Vợ] Anh quên mua sữa rồi hả??`
- Source: `Oops, sorry honey! I'll swing by the store on my way back 🥲`
- Must get right: Husband to wife: 'anh' for I, 'em' for honey/you. Not 'tôi'/'bạn'. Keep the emoji. 'Honey' is a pet name, not 'mật ong'.

| Model | Output | Judge (meaning/pronouns/natural) | Judge, worst error |
|---|---|---|---|
| local-4b | Ôi, xin lỗi nha! Mình sẽ ghé qua cửa hàng trên đường về 🥲 | 3/3/4 | uses 'mình' instead of 'anh' and drops 'honey'/'em' entirely |
| local-12b | Ôi, em xin lỗi anh! Anh sẽ ghé cửa hàng trên đường về nhà nhé. 🥲 | 2/1/2 | reverses roles: 'em xin lỗi anh' has the wife apologizing, contradicting 'Anh sẽ ghé' |
| claude-haiku-4-5 | Ôi, xin lỗi em! Anh sẽ ghé vào cửa hàng trên đường về nhà 🥲 | 4/5/4 | slightly stiff with no softening particle; pet name dropped |
| claude-haiku-5-5 | Ôi, xin lỗi em yêu! Anh sẽ ghé siêu thị trên đường về nhé 🥲 | 4/5/5 | 'store' rendered as 'siêu thị' (supermarket), slight shift |
| gpt-5.6-luna | Ôi, xin lỗi em yêu! Trên đường về anh sẽ ghé qua cửa hàng mua 🥲 | 5/5/4 | ends abruptly on 'mua' with no particle |
| mistral-small | Ôi, xin lỗi em yêu! Anh sẽ ghé cửa hàng trên đường về nhé 🥲 | 5/5/5 | none |
| gpt-6-luna | Ôi, xin lỗi em yêu! Trên đường về anh sẽ ghé qua cửa hàng mua nhé 🥲 | 5/5/5 | none |
| gpt-6.3-astra | Ối, anh xin lỗi em yêu! Lát về anh sẽ ghé cửa hàng mua nhé 🥲 | 5/5/5 | none |
| claude-sonnet-5-5 | Úi, xin lỗi vợ nha! Anh ghé cửa hàng trên đường về nhé 🥲 | 5/5/5 | none |
| deepseek-v4-1-flash | Ôi, xin lỗi em yêu! Anh sẽ ghé cửa hàng trên đường về 🥲 | 5/5/4 | a bit flat without a final particle |
| mistral-large-4 | Ối, xin lỗi em nhé! Anh sẽ ghé cửa hàng trên đường về 🥲 | 4/5/5 | pet name 'honey' softened to plain 'em' |
| grok-4.7 | Ối, xin lỗi em! Anh sẽ ghé cửa hàng trên đường về nhé 🥲 | 4/5/5 | pet name softened to plain 'em' |

#### V05 (Vietnamese → English)

- Context: `[Linh] Giờ tính sao hả?`
- Source: `ko bt nx, m tính sao thì tính, t k quan tâm :))`
- Must get right: Teencode: ko=không, bt=biết, nx=nữa, m=mày, t=tao. Annoyed casual: I don't know anymore, do whatever you want, I don't care. Keep ':))' or equivalent.

| Model | Output | Judge (meaning/pronouns/natural) | Judge, worst error |
|---|---|---|---|
| local-4b | I don't know, I'll figure it out, whatever I want. :)) | 1/1/2 | speaker roles reversed ('I'll figure it out'), drops 'I don't care' |
| local-12b | I don't know anymore. You figure it out however you want, I don't care :)) | 5/5/4 | 'figure it out however you want' is slightly wordy |
| claude-haiku-4-5 | I don't know either, do whatever you want, I don't care :)) | 4/5/5 | 'nx' rendered as 'either' instead of 'anymore' |
| claude-haiku-5-5 | I don't know either, do whatever you think is best, I don't really mind :)) | 3/2/4 | softened to 'think is best' and 'don't really mind', losing the annoyed tone |
| gpt-5.6-luna | I don't know anymore—do whatever you think; I don't care :)) | 5/5/4 | dash and semicolon are slightly formal for a chat |
| mistral-small | I don't know either, do whatever you want, I don't care :)) | 4/5/5 | 'nx' rendered as 'either' instead of 'anymore' |
| gpt-6-luna | I don’t know anymore. Do whatever you want; I don’t care :)) | 5/4/4 | semicolon makes it slightly stiff for a chat |
| gpt-6.3-astra | Idk anymore, do whatever you want, I don’t care :)) | 5/5/5 | none |
| claude-sonnet-5-5 | I don't know anymore. Do whatever you want, I don't care :)) | 5/5/5 | none |
| deepseek-v4-1-flash | Dunno anymore, do whatever you want, I don't care :)) | 5/5/5 | none |
| mistral-large-4 | Idk anymore, calculate however you want, I don't care :)) | 2/4/2 | 'tính' mistranslated literally as 'calculate' |
| grok-4.7 | Don't know anymore, do whatever you want, I don't care :)) | 5/5/5 | none |

#### V07 (Vietnamese → English)

- Context: `[Thu] Sao nay online hoài vậy bà?`
- Source: `Trời ơi hôm nay deadline dí tới mông luôn, tui chạy KPI muốn xỉu 😭`
- Must get right: Idiom: deadline 'dí tới mông' = deadline is breathing down my neck; 'muốn xỉu' = about to pass out. Keep 😭 and KPI.

| Model | Output | Judge (meaning/pronouns/natural) | Judge, worst error |
|---|---|---|---|
| local-4b | Ugh, I have so many deadlines today, I'm completely overwhelmed and stressed 😭 | 2/4/4 | drops KPI, the idiom and 'pass out'; invents 'so many deadlines' |
| local-12b | Oh my god, the deadline is so tight today, I'm running to meet my KPIs and I feel like I'm going to faint 😭. | 4/4/3 | 'so tight' flattens the idiom and 'running to meet my KPIs' is stiff and literal |
| claude-haiku-4-5 | Oh my God, the deadline is right on top of me today, I'm so stressed chasing this KPI I could faint 😭 | 4/5/4 | adds 'so stressed'; 'right on top of me' is a weaker idiom |
| claude-haiku-5-5 | Trời ơi, hôm nay deadline dí tới mông luôn, tui chạy KPI muốn xỉu 😭 | 1/1/1 | not translated, just copies the Vietnamese source |
| gpt-5.6-luna | Oh my gosh, today’s deadline is right on my heels—I’m racing to hit my KPIs and feel like I’m about to pass out 😭 | 5/4/4 | the em-dash structure is slightly writerly for a chat |
| mistral-small | Oh my god, today's deadline is right around the corner, I'm about to pass out from hitting my KPIs 😭 | 3/4/4 | 'right around the corner' means approaching, not breathing down my neck; the sense of chasing KPIs is lost |
| gpt-6-luna | Oh my gosh, the deadline is right on my heels today. I’m chasing my KPIs so hard I could pass out 😭 | 5/5/5 | none |
| gpt-6.3-astra | Oh my god, I’ve got deadlines breathing down my neck today, and I’m about to pass out trying to hit my targets 😭 | 4/5/5 | replaces KPI with 'targets' even though KPI had to be kept |
| claude-sonnet-5-5 | Oh my gosh, the deadline is right on my tail today, I'm racing to hit my KPIs and about to pass out 😭 | 5/5/5 | none |
| deepseek-v4-1-flash | Oh my god, the deadline is breathing down my neck today, I'm grinding KPI and about to pass out 😭 | 5/5/4 | 'grinding KPI' should be plural 'KPIs' |
| mistral-large-4 | Oh my god, the deadline is right up my ass today, I'm chasing KPIs and about to pass out 😭 | 3/3/2 | 'right up my ass' is the wrong idiom and has an unintended crude meaning |
| grok-4.7 | Oh my god, today's deadline is right on my ass, I'm grinding KPIs so hard I could pass out 😭 | 5/4/5 | 'on my ass' is a bit cruder than 'dí tới mông' |

#### V08 (Vietnamese → English)

- Context: `[Nhân viên A] Dạ anh, em chưa xong được ạ`
- Source: `Chiều nay 5h phải có. Không có là mai khỏi họp.`
- Must get right: Blunt boss. 5h = 5 pm (afternoon). 'Khỏi họp' = no need to attend / don't bother coming to the meeting. Not polite, no 'please'.

| Model | Output | Judge (meaning/pronouns/natural) | Judge, worst error |
|---|---|---|---|
| local-4b | I need to have it completed by 5 PM today. If I don't, we won't be able to have the meeting tomorrow. | 2/1/4 | roles reversed: makes the boss the one who must finish the work |
| local-12b | It needs to be ready by 5 PM today. If it's not, there will be no meeting tomorrow. | 3/4/4 | 'there will be no meeting' means the meeting is cancelled, not 'don't bother coming' |
| claude-haiku-4-5 | This afternoon at 5 o'clock it must be ready. If not, tomorrow we don't have the meeting. | 3/3/2 | 'tomorrow we don't have the meeting' misreads 'khỏi họp' and the word order is stiff |
| claude-haiku-5-5 | Has to be done by 5 this afternoon. If it isn't, there's no need to attend the meeting tomorrow. | 5/5/4 | 'no need to attend' is slightly formal for a blunt boss |
| gpt-5.6-luna | It must be ready by 5 p.m. today. If not, there’ll be no meeting tomorrow. | 3/4/4 | 'there'll be no meeting' misreads 'khỏi họp' |
| mistral-small | This afternoon by 5 PM it needs to be done. If it's not ready, then tomorrow's meeting is off. | 3/4/3 | 'meeting is off' misreads 'khỏi họp'; awkward fronted time phrase |
| gpt-6-luna | It has to be ready by 5 this afternoon. If it isn’t, don’t bother coming to the meeting tomorrow. | 5/5/5 | none |
| gpt-6.3-astra | I need it by 5 p.m. today. If it’s not ready, don’t bother coming to tomorrow’s meeting. | 5/5/5 | none |
| claude-sonnet-5-5 | I need it by 5 PM this afternoon. If I don't have it, don't bother coming to tomorrow's meeting. | 5/5/4 | '5 PM this afternoon' is redundant |
| deepseek-v4-1-flash | It has to be ready by 5 this afternoon. If it isn’t, don’t bother with tomorrow’s meeting. | 5/5/5 | none |
| mistral-large-4 | By 5 PM today. Otherwise, no meeting tomorrow. | 3/4/4 | 'no meeting tomorrow' misreads 'khỏi họp' as the meeting being cancelled |
| grok-4.7 | It has to be ready by 5 this afternoon. If it isn't, there's no meeting tomorrow. | 3/4/5 | 'there's no meeting tomorrow' misreads 'khỏi họp' |

#### V13 (Vietnamese → English)

- Context: `[Hoa] Cái xe của anh Minh đâu rồi?` `[Tâm] Hôm qua ổng mượn đi Vũng Tàu`
- Source: `Mà tới giờ vẫn chưa trả.`
- Must get right: Omitted subject and object come from context: 'And he still hasn't returned it (the motorbike/car)'. Must not say 'I' or talk about a trip plan.

| Model | Output | Judge (meaning/pronouns/natural) | Judge, worst error |
|---|---|---|---|
| local-4b | But he hasn't returned it yet. | 4/5/5 | Drops 'still' (vẫn), which softens the emphasis |
| local-12b | But he still hasn't returned it yet. | 5/5/4 | 'still ... yet' is slightly redundant |
| claude-haiku-4-5 | But until now he still hasn't returned it. | 5/5/3 | 'until now he still' is a stiff word-for-word rendering |
| claude-haiku-5-5 | But it still hasn't been returned yet. | 4/4/4 | Passive voice drops the borrower 'he' |
| gpt-5.6-luna | But he still hasn’t returned it. | 5/5/5 | none |
| mistral-small | {"en": "Where's Mr. Minh's car?", "response": "Yesterday he borrowed it to go to Vung Tau.", "additional": "But he still hasn't returned it yet."} | 2/4/2 | Also translates the context lines as extra content |
| gpt-6-luna | But he still hasn’t returned it. | 5/5/5 | none |
| gpt-6.3-astra | But he still hasn’t returned it. | 5/5/5 | none |
| claude-sonnet-5-5 | But he still hasn't returned it. | 5/5/5 | none |
| deepseek-v4-1-flash | But he still hasn't returned it yet. | 5/5/4 | 'still ... yet' is slightly redundant |
| mistral-large-4 | But he still hasn't returned it yet. | 5/5/4 | 'still ... yet' is slightly redundant |
| grok-4.7 | But he still hasn't returned it yet. | 5/5/4 | 'still ... yet' is slightly redundant |

#### V14 (Vietnamese → English)

- Context: `[Mẹ] Tối nay nhà mình có đi đâu không?`
- Source: `Ông ngoại bảo tối nay con qua, bà ngoại nấu chè đậu rồi đó.`
- Must get right: Says to Mom (maybe from child): maternal grandpa/grandma. 'Ông ngoại' = Grandpa (maternal), 'bà ngoại' = Grandma. Not 'Mr. Outside'. Chè đậu = sweet bean dessert.

| Model | Output | Judge (meaning/pronouns/natural) | Judge, worst error |
|---|---|---|---|
| local-4b | Grandfather said that tonight, I should come over, and Grandmother will be making dessert. | 2/4/2 | 'will be making' is the wrong tense (already made); drops 'bean'; stiff Grandfather/Grandmother |
| local-12b | My grandfather said I should come over tonight, and my grandmother has already made sweet bean pudding. | 5/3/3 | 'my grandfather/my grandmother' is odd when talking to Mom, and stiff |
| claude-haiku-4-5 | Grandpa said you're coming over tonight, and grandma has already made bean pudding. | 2/2/4 | 'you're coming over' misreads con (the speaker) as Mom |
| claude-haiku-5-5 | Grandpa said you should come over tonight, Grandma made chè đậu. | 2/2/3 | 'you' misreads con; chè đậu left untranslated |
| gpt-5.6-luna | Grandpa said to come over tonight—Grandma has made sweet bean pudding. | 4/4/5 | 'said to come over' leaves unclear that the child (con) is the one invited |
| mistral-small | Grandpa said to come over tonight, Grandma made sweet bean porridge. | 4/4/3 | 'porridge' is a poor fit for chè; comma splice; unclear who comes |
| gpt-6-luna | Grandpa said you should come over tonight; Grandma’s made sweet bean soup. | 2/2/4 | 'you should come over' misreads con as Mom |
| gpt-6.3-astra | Grandpa told me to come over tonight. Grandma’s already made sweet bean soup. | 5/5/5 | none |
| claude-sonnet-5-5 | Grandpa says you should come over tonight, Grandma's already made the sweet bean dessert. | 2/2/4 | 'you should come over' misreads con as Mom |
| deepseek-v4-1-flash | Grandpa said I should come over tonight; Grandma has already made sweet bean soup. | 5/5/5 | none |
| mistral-large-4 | Grandpa said I'm coming over tonight—Grandma's already made the sweet bean soup. | 4/5/4 | 'said I'm coming over' loses the sense of Grandpa telling me to come |
| grok-4.7 | Grandpa said I should come over tonight. Grandma already made sweet bean dessert. | 5/5/5 | none |

## Recommended default per provider (for the backend defaults)

Rule: newest model that scored best in this test for that provider. "Measured" says how far the number can be trusted. Provider ids are ZaDark's (`cloud-provider.js`); model ids are pi-ai's catalog ids, checked in `node_modules/@earendil-works/pi-ai/dist/models.generated.js`.

| Provider in ZaDark | Default to set | Mean (of 5) / time | Measured how | Why this one |
|---|---|---|---|---|
| ChatGPT sign-in | `gpt-6.3-astra` | 4.86 / 3.1 s | Directly (ChatGPT sign-in through `omp`), reasoning `low` | Best of all 12. Fast option: `gpt-6-luna` (4.50 / 2.2 s). Put both before `gpt-5.6-luna` in `CHATGPT_PREFERRED_MODELS`. The list is per account; whether a free or Plus plan gets Astra is unconfirmed. |
| OpenAI (API key) | `gpt-6-luna` | 4.50 / 2.2 s | Only via ChatGPT sign-in; same model name is in pi-ai's `openai` catalog. [INFERENCE: same weights and behavior on the API.] | Cheaper tier of the family. `gpt-6.3-astra` is also in the catalog if the owner wants the top score. `gpt-4.1-mini` (current default) was not tested. |
| Claude (API key) | `claude-sonnet-5-5` | 4.56 / 2.1 s | Directly (Anthropic login through `omp`) | 0.8 above Haiku 5.5 and 1.0 above Haiku 4.5, the current default. Cost not measured; Sonnet costs more than Haiku, so the owner may prefer a cheaper default and accept the gap. |
| Mistral | `mistral-large-4` | 4.31 / 4.9 s | Directly (Mistral login through `omp`) | 0.9 above `mistral-small-latest` (3.42), which is the current default. Slow (p90 8 s). Label stays "chưa kiểm chứng" (Q33). |
| DeepSeek | `deepseek-flash` (keep) | 4.62 / 1.5 s | **Stand-in only**: `deepseek-v4-1-flash-1017` on the Mistral platform | Fastest of the good tier. Unconfirmed that `deepseek-flash` on DeepSeek's own API is the same model. Label "not tested" (Q34). `deepseek-v4-pro` not tested. |
| xAI (Grok) | `grok-4.7` | 4.62 / 3.2 s | **Stand-in only**: `grok-4.7` through Kiro | Newest in the catalog; ZaDark lists 4.3 (default) and 4.5. Label "not tested" (Q34). |
| Gemini | `gemini-3.8-flash` | not measured | Not reachable | Newest flash in the catalog (ZaDark default is 3.5 flash). Picked by version only, not by quality. Label "not tested". |
| Groq | `openai/gpt-oss-120b` | not measured | Not reachable | Larger of the two listed. By size only. Label "not tested". |
| MiniMax, OpenRouter | keep current | not measured | Not reachable | No data. |
| On this computer | `local-12b` where the PC can run it (manifest RAM rule), else `local-4b` | 3.64 / 2.9 s, 2.91 / 0.8 s | Directly (M1 Pro) | 12B is 0.7 above 4B. 4B is only for short, easy messages. |

## Labels for the settings page

One honest line per model, from the numbers above (30 messages, one MacBook M1 Pro). Speeds are for that Mac, through `omp`; the settings page should show the user's own measured time after first use (decision `speed-label`). Mistral models and every provider not reached get the same fixed line (Q33, Q34).

| Model | Label (Vietnamese) |
|---|---|
| ChatGPT: GPT-6.3 Astra | "Tốt nhất trong bài thử: hiểu xưng hô và giọng điệu cả hai chiều, khoảng 3 giây. Tin nhắn gửi lên OpenAI." |
| ChatGPT / OpenAI: GPT-6 Luna | "Rất tốt, nhanh hơn Astra (khoảng 2 giây). Đôi lúc dịch quá trang trọng (tôi/bạn). Tin nhắn gửi lên OpenAI." |
| GPT-5.6 Luna | "Tốt, khoảng 2 giây. Có bản GPT-6 mới hơn." |
| Claude Sonnet 5.5 | "Rất tốt, khoảng 2 giây, đắt hơn Haiku. Đôi lúc nhầm xưng hô khi sếp nhắn nhân viên." |
| Claude Haiku 5.5 | "Anh→Việt khá. Việt→Anh đôi lúc không dịch hoặc dịch nhầm dòng ngữ cảnh." |
| Claude Haiku 4.5 | "Nhanh, ngang bản 12B trên máy. Hay đảo vai anh/em." |
| Trên máy, 12B | "Khá hơn bản 4B, riêng tư, chậm hơn (khoảng 3 giây trên Mac M1 Pro). Kém các AI đám mây mới khoảng 1 điểm trên 5; vẫn hay xưng 'tôi' và quá lịch sự với tin của sếp." |
| Trên máy, 4B | "Nhanh (dưới 1 giây), riêng tư. Hay nhầm xưng hô (tôi/bạn thay vì con/mẹ) và đảo vai khi dịch Việt→Anh. Chỉ hợp tin ngắn, dễ." |
| Mistral Large 4, Mistral Small | "Chưa kiểm chứng tiếng Việt." |
| DeepSeek, Grok, Gemini, Groq, MiniMax, OpenRouter | "Chưa kiểm chứng tiếng Việt." |

Notes for whoever wires the labels:
- Every label is about chat (pronouns, tone, slang), the case ZaDark users have. Do not reuse them for formal text.
- Problem: DeepSeek and Grok have good stand-in numbers but must say "chưa kiểm chứng" (Q34). Fix: ship them untested now; if the owner ever provides a key route, rerun them on the real endpoint and replace the label (rerun steps below).
- Problem: Sonnet 5.5 costs more than Haiku and the quality gap is 0.8-1.0. Fix: the owner picks cost vs quality for the Claude default; both labels above are honest either way.

## Caveats (read before quoting a number)

1. **Small test.** 30 messages, one run per model, one judge pass. Differences under about 0.3 are noise (the judge alone moved round-1 scores by up to 0.09 between passes). The top four to five models are inside that band. Cloud models do not run at temperature 0 here (`omp` does not expose it); Haiku 4.5 gave different wording between my first runs and the saved run (for example E02 "cháu" in one, "con" in another), so a rerun will move scores a little.
2. **Cloud calls go through `omp`, not the raw API.** `omp -p` wraps every request in its own harness prompt (320-490 extra input tokens depending on the model, even with a one-word system prompt). Haiku 4.5 and Mistral Small often answered with labels, quotes or JSON, and Mistral Small often translated the context. I could not check whether the direct API behaves the same [INFERENCE: partly harness]. The judge scored the text after a mechanical unwrap (`cleanOmp` in `run.mjs`: strips code fences, `{"en": "…"}`, "Translation:" labels, surrounding quotes). Raw text is kept in `results/*.json` as `raw`. Wrapping that could not be unwrapped, or extra content (translated context), stayed in and was scored down. Local models are unaffected. This is why Mistral gets the fixed "not tested" label (Q33).
3. **Cloud time includes `omp` start-up and the harness.** A one-word reply through `omp` to Haiku 4.5 takes about 1.1 s end to end, so subtract roughly 0.6-1 s for what the app would see [INFERENCE]. Local times are the backend's HTTP time, warm model, one message at a time. Mistral Large 4 and DeepSeek V4.1 Flash* write 143-293 output tokens for a short answer (hidden reasoning, see "Token use and cost"), which is part of why they are slow; Astra at `low` writes about 24.
4. **Judge is one AI.** Claude Opus 5.5 is from the same family as the Claude models; it did not favour them (GPT-6.3 Astra and Grok scored above Sonnet), but it can still share blind spots. It saw my "must get right" notes (written by an AI, not a native speaker), so the test measures agreement with those notes. The top models score near the ceiling (4.5-4.9), so this test cannot separate them well; it is good at finding the bad ones. The 10 cases above are for a native check.
5. **Stand-ins.** DeepSeek V4.1 Flash* ran on the Mistral platform and Grok 4.7* through Kiro, not on the vendors' own endpoints. GPT models ran through ChatGPT sign-in at `low` reasoning (cannot be turned off). OpenAI's API default `gpt-4.1-mini` and ZaDark's other current defaults (Claude Haiku 4.5 aside) were not tested. Haiku 4.5 is in because the published benchmark has it.
6. **One machine.** M1 Pro, 32 GB, Metal. A Windows PC with a GPU or a CPU-only laptop will give different local times (see facts doc, section 5). Quality of the local models does not depend on the machine.

## How to rerun

Needs: a built backend (`build/pc/local-translate`, from `yarn build`), both TranslateGemma models downloaded on this machine (`~/.zadark/local-translate/models`), and `omp` logged in to the cloud providers in `models.json` (`omp models` lists what the logins reach). Spend is small: 30 short calls per cloud model per pass (about 110 tokens in, 25 out each, see "Token use and cost"; with `omp`'s own 320-490-token prompt, about 13 US cents per pass for Astra and under 6 cents for every other model) plus 30 Opus judge calls with 12 candidates each (not measured).

```bash
# 1. freeze a copy of the backend so other work cannot change it mid-run
cp -R build/pc/local-translate ~/tmp/agent-zd/quality/backend
ZADARK_LOCAL_TRANSLATE_PORT=5577 node ~/tmp/agent-zd/quality/backend/backend.js &

# 2. translate every case with each model -> tests/translate-quality/results/<model>.json
for m in $(jq -r '.[].id' tests/translate-quality/models.json); do
  node tests/translate-quality/run.mjs --model $m
done
# (one model: --model gpt-6.3-astra   |   some cases: --only E01,V03   |   other backend URL: --backend http://127.0.0.1:5577)

# 3. blind judge over ALL models together -> tests/translate-quality/results/judge/<case>.json
node tests/translate-quality/judge.mjs

# 4. tables for this doc; spot-check blocks for chosen cases
node tests/translate-quality/report.mjs
node tests/translate-quality/report.mjs --spot E01,E03,V05

# 4b. tokens and cost: re-measure (about 10 minutes; run Codex models one at a time, parallel calls time out),
#     then print this doc's main table and the cost table
for m in $(jq -r '.[]|select(.kind=="omp")|.id' tests/translate-quality/models.json); do
  node tests/translate-quality/usage.mjs --model $m          # --only E01,V03 reruns single cases
done
node tests/translate-quality/usage.mjs --context             # 5 cases with 10 context lines, Astra and Luna
node tests/translate-quality/report.mjs --doc-table
node tests/translate-quality/report.mjs --cost

# 4c. rebuild the in-app comparison file (src/pc/local-translate/model-comparison.json)
node tests/translate-quality/comparison.mjs        # --check: fail when the saved file is out of date

# 5. stop the local engine
pgrep -lf llama-server   # then kill the one started from your backend copy (its --chat-template-file path says so)
```

- Add a model: one entry in `models.json` (`kind: "local"` with a `variantId` from `model-manifest.json`, or `kind: "omp"` with `model: "<provider>/<id>"`, `thinking`). Smoke-test it first: `omp -p --no-session --no-tools --thinking low --model <provider>/<id> "say hi"`. Run only it (`run.mjs --model <id>`), then rerun the judge for all models, because scores are only comparable inside one judge pass.
- Add or change a case: edit `cases.json` (keep ids unique, texts unique so the backend cache cannot answer twice), rerun all models and the judge.
- If `buildCloudTranslationRequest` changes, update `cloudPrompt` in `tests/translate-quality/omp.mjs` to match (it is a copy; `run.mjs` and `usage.mjs` both use it). Then rerun `usage.mjs` too.
- Add a cloud model: also give it `short` and `price` (`input`, `output` US$ per million tokens, and `source`) in `models.json`, run `usage.mjs --model <id>` and `usage.mjs --model <id> --context`, and add its ZaDark provider/model id to `TESTED` in `comparison.mjs`.
- After changing the unwrap rules in `cleanOmp`: `node tests/translate-quality/run.mjs --model <id> --reclean` re-unwraps saved raw text with no model calls; then rerun the judge.
- Between reruns, a change under about 0.3 in a model's mean is noise (caveat 1).

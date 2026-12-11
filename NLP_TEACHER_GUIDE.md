# NLP in Mining Intelligence (Teacher Demo)

## What was added

Ask LANZEY now uses a small, explainable **rule-based Natural Language Processing (NLP)** pipeline. A user can ask a mining question in ordinary English; the backend identifies its topic and useful details, then uses those details to query the project database.

This is NLP, but it is **not a trained machine-learning model or an LLM**. The rules are intentionally readable and do not need an API key or extra package.

## Code locations

- `backend/src/services/nlp.js` — text normalization, tokenization, intent classification, and entity extraction.
- `backend/src/routes/query.js` — calls the NLP service and uses the detected intent, mine, and years for Prisma database queries.
- `frontend/src/services/api.ts` — types the returned NLP analysis.
- `frontend/src/pages/AskLanzeyPage.tsx` — shows the detected intent, matched terms, and extracted entities on screen.

## How the pipeline works

1. **Normalize:** make text lowercase and replace punctuation/accents consistently.
2. **Tokenize:** split a question into words, such as `show coal output for 2025` → `show`, `coal`, `output`, `for`, `2025`.
3. **Classify intent:** compare the words and phrases against a mining vocabulary for production, geology, reserves, machinery, environment, risk, documents, and dispatch.
4. **Extract entities:** detect calendar years (including phrases such as “last 5 years”) and match mine names/codes known to the database.
5. **Retrieve evidence:** route the intent to the matching Prisma query and return database-backed records and sources.
6. **Explain the result:** Ask LANZEY shows the chosen intent, matched words, and extracted mine/year values with the answer.

## Live demonstration

In the app, open **Ask LANZEY** and ask:

> Show coal output for the last 5 years at Nigahi Mine

The NLP panel should show the production intent, matched term(s), and the years/site found in the database. If a site with that name is not present in the database, try a mine name shown in the app's Sites data.

## Short explanation for the teacher

> “I added an explainable rule-based NLP pipeline to Ask LANZEY. It cleans and tokenizes the user’s question, classifies its mining intent using a domain synonym dictionary, and extracts site and year entities. The backend uses those results to select the relevant database query. The interface displays the detected intent and matched terms so the process is auditable. The current version is rule-based, so it does not claim to understand every phrasing like a trained language model.”

## What to say about match strength

The percentage labelled **Match strength** is based on matching vocabulary rules. It is not a statistical probability or a claim that the answer is factually correct. The answer itself is retrieved from the project database, and its separate answer-confidence/source fields remain distinct.

## Current limitations

- The vocabulary targets mining questions written in English.
- Unlisted synonyms, spelling mistakes, and Hindi/Hinglish need additional rules.
- A mine must exist in the database for its name/code to be extracted.
- Rule-based NLP is transparent and lightweight, but less flexible than a trained language model.

To extend it, add domain phrases to `INTENT_TERMS` in `backend/src/services/nlp.js` and add a matching database handler in `backend/src/routes/query.js` when a new intent needs one.

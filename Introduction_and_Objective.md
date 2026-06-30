# Marsh Warden: Fast Adaptive RAG for Sri Lankan Wetland Conservation

## Introduction

Sri Lanka contains a wide range of wetland ecosystems, including marshes, lagoons, mangroves, tanks, floodplains, and coastal wetlands. These systems support biodiversity, water regulation, flood attenuation, carbon storage, livelihoods, fisheries, agriculture, tourism, and cultural values. They are also exposed to urban encroachment, pollution, invasive species, land conversion, weak enforcement, and climate-related pressures.

Wetland governance in Sri Lanka is document-heavy and institutionally complex. Relevant information is spread across national policies, action plans, ordinances, management plans, biodiversity strategies, watershed policies, waste management policies, and other environmental reports. Users often need to compare rules, identify protected area categories, find agency responsibilities, interpret penalties, or understand management steps across multiple documents. This creates a practical knowledge barrier for researchers, students, policymakers, field officers, conservation practitioners, and the public.

Marsh Warden addresses this barrier through a full-stack Retrieval-Augmented Generation application. The system retrieves evidence from indexed PDF documents, reranks the evidence, sends grounded context to Gemini 2.5 Flash, and returns Markdown answers with source references and an evidence panel. The current project has been simplified to a single **Fast Adaptive** response mode: every query uses the fast retrieval path, but answer depth changes based on the wording of the user prompt.

For example, direct factual questions receive concise answers. Prompts containing words such as `what are`, `how many`, `describe`, `informative`, `list`, `compare`, or `steps` trigger more descriptive, structured responses with headings, bullets, and tables where useful.

## System Overview

Marsh Warden combines semantic retrieval, keyword retrieval, reranking, tool calling, and answer-quality metadata:

- Query normalization and intent detection
- Multi-query expansion with up to five query variants
- FAISS semantic search using BGE embeddings
- BM25 keyword search for exact term matching
- Reciprocal Rank Fusion to merge ranked retrieval lists
- Cross-encoder reranking with `ms-marco-MiniLM-L-6-v2`
- Relevance filtering with a default threshold of `0.60`
- Adjacent chunk expansion for local context
- Gemini 2.5 Flash native function calling
- Verification, gap probing, source quality scoring, and answer planning tools
- Structured response metadata: answer, sources, citations, evidence summary, confidence, quality, and cache status
- Source evidence panel support in the React UI
- Retrieval feedback collection
- Semantic cache for near-duplicate queries
- Query logging and index refresh support

## Objective

The objective of Marsh Warden is to provide an accessible, evidence-grounded chatbot for Sri Lankan wetland conservation and environmental policy questions.

The project aims to:

1. Reduce the knowledge barrier around wetland policy, protected area rules, conservation strategies, and management plans.
2. Help users retrieve accurate answers from a fragmented document corpus.
3. Support both short factual questions and detailed descriptive questions through one Fast Adaptive response mode.
4. Provide citations and source evidence so users can inspect where answers came from.
5. Improve retrieval quality through hybrid FAISS/BM25 search, RRF fusion, cross-encoder reranking, and relevance filtering.
6. Support practical workflows such as listing categories, comparing rules, counting items, describing policies, and explaining procedural steps.
7. Capture feedback and query logs for continuous improvement.

## User Prompting Objective

The chatbot is designed to respond differently based on how the user asks the question:

| Prompt phrase | Expected answer style |
| --- | --- |
| `what are` | Descriptive explanation or categorized list |
| `how many` | Count, total, and supporting source list |
| `describe` | Context-rich explanation |
| `informative` | Longer answer with headings and details |
| `list` | Bullet-point response |
| `compare` | Table or side-by-side comparison |
| `steps` | Workflow or procedural explanation |

This makes the chatbot easier to use without requiring users to select multiple modes.

## Expected Impact

Marsh Warden can support:

- Environmental students and researchers reviewing policy documents
- Conservation professionals comparing regulations and management approaches
- Policymakers and officers looking for source-grounded summaries
- Civil society and community users seeking understandable wetland information
- Project teams preparing reports, plans, and evidence-based explanations

By combining fast retrieval with adaptive answer depth, Marsh Warden provides a practical interface for navigating Sri Lanka's wetland conservation knowledge base.


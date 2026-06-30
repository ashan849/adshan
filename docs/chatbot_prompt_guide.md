# Marsh Warden Chatbot Prompt Guide

Marsh Warden uses one answer mode: Fast Adaptive. It always uses the fast retrieval path, but the answer length and structure adapt to the way the question is written.

## How To Ask

Use clear action words to tell the chatbot what kind of answer you need.

| Prompt style | Use when you want | Example |
| --- | --- | --- |
| `what are` | A descriptive list or explanation | `What are the rules for national parks and sanctuaries?` |
| `how many` | Counts, totals, or categories | `How many protected area categories are listed in the documents?` |
| `describe` | A descriptive answer with context | `Describe the role of wetlands in flood control.` |
| `informative` | A fuller answer with headings and details | `Give an informative answer about wetland restoration methods.` |
| `list` | Short bullet points | `List the key agencies involved in wetland conservation.` |
| `compare` | A table or side-by-side answer | `Compare sanctuary, national park, and strict nature reserve rules.` |
| `steps` | A process or workflow | `What are the steps for preparing a wetland management plan?` |
| `summarize` | A short evidence-based summary | `Summarize the National Wetland Policy.` |

## Prompt Templates

Detailed answer:

```text
Give an informative answer about [topic]. Include the main rules, responsible agencies, and citations.
```

Comparison:

```text
Compare [item 1], [item 2], and [item 3] in a table. Include rules, restrictions, and document citations.
```

Counts:

```text
How many [items/categories] are mentioned in the documents? List each one with its source.
```

Steps:

```text
What are the steps to [process]? Explain each step and cite the source document.
```

Document-specific answer:

```text
Using [document name], describe [topic] with page citations.
```

## Accuracy Tips

- Include exact document names when you know them.
- Include the policy, act, section, year, place, or agency if your question is specific.
- Ask one main question at a time for better retrieval.
- Use `compare` when you expect a table.
- Use `informative` or `describe` when you want a fuller answer.

## Examples

```text
What are the rules related to sanctuary, national park, and strict nature reserve categories?
```

```text
How many protected area categories are identified under the Fauna and Flora Protection Ordinance?
```

```text
Describe the main threats to Sri Lankan wetlands and list the policy responses.
```

```text
Compare national parks and sanctuaries in a table with restrictions and citations.
```

```text
What are the steps for wetland restoration according to the available documents?
```


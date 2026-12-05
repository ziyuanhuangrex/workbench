# Knowledge Package Filtering

**Author:** Ziyuan Huang  
**Project:** Manufacturing Knowledge Workbench  
**Language:** JavaScript (ES modules)

[Full repository](https://github.com/ziyuanhuangrex/workbench) | [Sample source](../../src/utils/filterKnowledgePackages.js)

The sample is the complete `filterKnowledgePackages.js` module from the frontend's local data path. A knowledge package groups documents with metadata such as product, business scene, and workflow stage. The function returns packages that satisfy the selected filters and keyword query.

The module builds `Map` indexes for related metadata, combines selected filters with AND conditions, and searches package fields, related metadata, and attached document fields with a case-insensitive substring match. Optional fields use nullish defaults. When a package has no status, its attached file statuses determine whether it passes the status filter.

This is local filtering, not the separate backend API search or a machine-learning retrieval model. The original logic is unchanged; edits are limited to English comments, whitespace, and optional trailing commas. The repository URL appears in a comment at the top of the code.

## Generate the two-page PDF

With Python and ReportLab installed, run from the repository root:

```bash
python docs/code-sample/render_sample.py /tmp/Ziyuan_Huang_Code_Sample.pdf
```

The PDF contains the complete module, with no omitted statements. Page 1 contains normalization and metadata indexes; page 2 contains package filtering and keyword matching. The renderer checks line widths and page capacity rather than silently clipping code.

## Validation

```bash
node --check src/utils/filterKnowledgePackages.js
node --test 'src/**/*.test.js'
```

The PDF is formatted to the requested two-page limit. Submission file-type and language requirements should be checked against the application portal.

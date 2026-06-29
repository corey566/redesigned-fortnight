# Media and Provenance

## Licensed providers

Pexels and Unsplash results preserve the provider URL, creator information, source page and provider-specific usage notes. Adoption does not remove attribution metadata.

## Local generation

ComfyUI accepts an API-format workflow containing placeholders:

```text
{{prompt}}
{{negative_prompt}}
{{width}}
{{height}}
```

Generation jobs store prompts, workflow provider, dimensions and the resulting media record.

## Quality evaluation

Deterministic checks cover dimensions, minimum width, alt text and required attribution. A vision-capable provider can add relevance, clarity, brand-safety and accessibility scores. Failure of vision analysis does not delete the asset; it produces a visible warning.

## Content restrictions

The built-in media workflow blocks age-restricted gambling promotion, explicit sexual content, self-harm instructions, drug purchasing and weapon-instruction prompts.

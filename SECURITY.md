# Security

EvalForge Studio is a local-first project. The bundled demo does not send prompts, datasets, or outputs to a remote service.

Do not commit API keys, private datasets, exported customer tickets, or production run artifacts. If a future provider adapter is added, it should read credentials from environment variables and document the data flow clearly.

Please report security issues privately instead of opening a public issue with exploit details.

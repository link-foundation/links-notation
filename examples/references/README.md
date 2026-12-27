# Reference-first configuration

Each line below is an anonymous link. The first word selects a relation
and the rest are its arguments. These are the proposed settings in
[agent-commander #103](https://github.com/link-assistant/agent-commander/issues/103).
The application interprets durations, booleans and precedence.

## Global settings

```lino
schema 1
defaults timeout-ms 900000
defaults json true
tool codex reasoning-effort high
tool codex native agents.max_concurrent_threads_per_session 256
tool claude model sonnet
tool qwen model qwen3-coder
profile review read-only true
profile review timeout-ms 300000
```

## Temporary overlay

```lino
defaults timeout-ms 120000
tool codex connector app-server
tool codex transport stdio
tool pi connector rpc
tool pi transport stdio
```

## One invocation

This illustrates the proposed CLI. The tests extract the argument without
running the command.

```sh
start-agent --tool codex --config trial.lino \
  --config-lino 'defaults timeout-ms 60000' --prompt 'Summarize the changes'
```

## Shared identity

Two profiles need to refer to the very same policy, so give it one ID.

```lino
review-policy:
  read-only true
  timeout-ms 300000
profile review uses review-policy
profile audit uses review-policy
```

## Check the examples

Run from the checkout root. The first two commands check independent
examples. The last command intentionally exits 1.

```sh
node js/bin/lino-check.js --markdown --config js/lino-docs.json examples/references/README.md
node js/bin/lino-check.js --config js/lino-docs.json examples/references/*.lino
node js/bin/lino-check.js --rule unused-definition=error examples/references/negative/*.lino
```

The [negative global file](negative/global.lino) reproduces the original
seven unused IDs. The [overlay](negative/trial.lino) reconstructs the
four section names from the proposed settings. The [one-shot input](negative/once.lino)
defines just one unnecessary ID. Keep layers separate. Concatenating them
creates four additional conflicts. See the [migration guide](../../docs/checking-documents.md).

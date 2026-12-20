ABOUTME: Requirement R-CONFIG-17 of Rigger's requirement register, with any rows that continue it.

| id | requirement | made true by | checked by | from |
|---|---|---|---|---|
| R-CONFIG-17 | Rigger connects to the Temporal Service as `temporal.tls` says: without TLS where it is `false`, and with TLS where it is `true` or an object. An object's keys are `caFile`, `certFile`, `keyFile` and `serverName`, each optional. What each form does is in `### R-CONFIG-17 — How Rigger connects under temporal.tls`. | the engine | the test suite | D40 |

### R-CONFIG-17 — How Rigger connects under temporal.tls

A host "by name" is any host in `address` other than an IP address.

| `temporal.tls` | `address`'s host | How Rigger connects | Scope |
|---|---|---|---|
| `false` | by name or an IP address | without TLS | in |
| `true` | by name | with TLS, verifying the Service's certificate against the public certificate authorities Rigger's runtime trusts by default | in |
| an object without `caFile` | by name, or an IP address where the object gives `serverName` | with TLS, verifying the Service's certificate as for `true` | in |
| an object with `caFile` | by name, or an IP address where the object gives `serverName` | with TLS, accepting the Service's certificate only where the authority in `caFile` issued it | in |
| an object with `certFile` and `keyFile` | by name, or an IP address where the object gives `serverName` | with TLS, presenting the client certificate in `certFile`, with its private key in `keyFile` | in |
| an object with `serverName` | by name or an IP address | with TLS, checking the Service's certificate against `serverName` in place of the host in `address` | in |
| `true` or an object, beside a `temporal.apiKeyEnv` | by name, or an IP address where the object gives `serverName` | as the rows above give for that form and host, and authenticating with the key as well | in |
| `true` | an IP address | — | out: `R-CONFIG-22` refuses it, with or without `apiKeyEnv` |
| an object without `serverName` | an IP address | — | out: `R-CONFIG-22` refuses it, whatever else the object gives, `certFile` and `keyFile` among them, and with or without `apiKeyEnv` |
| an object with one of `certFile` and `keyFile` alone | any | — | out: `R-CONFIG-18` refuses it |
| any other value, or an object with a key this table does not name | any | — | out: `R-SCHED-10` refuses it, naming the key |
| `false`, beside a `temporal.apiKeyEnv` | any | — | out: `R-CONFIG-19` refuses it |

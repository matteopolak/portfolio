---
title: axum-codec
date: 2024-07-09
tags: [rust, axum, http, content negotiation, procedural macros, serde]
repository: https://github.com/matteopolak/axum-codec
website: https://crates.io/crates/axum-codec
trail:
  - 'One request type, *many* wire formats'
  - 'Picks the reply format from HTTP headers'
  - '*Zero-copy* borrowed data in Rust'
---

A content-negotiation layer that decodes one request type from multiple wire formats, selects response codecs from HTTP headers, supports zero-copy borrowed data, and generates serialization derives through procedural macros.

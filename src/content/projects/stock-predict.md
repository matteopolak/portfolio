---
title: stock-predict
date: 2021-11-15
tags: [typescript, tensorflow, lstm, machine learning]
repository: https://github.com/matteopolak/stock-predict
aiFeature: true
trail:
  - 'Guesses the *next closing price*'
  - 'A stacked *LSTM* over sliding windows'
  - 'All from the command line'
---

A command-line forecasting pipeline that fetches historical market data, constructs sliding price windows, trains a stacked LSTM recurrent network, persists the resulting model, and estimates the next closing price.

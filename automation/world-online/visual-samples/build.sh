#!/bin/sh
# Bundles src/ into dist/samples.js (a plain script, so the pages open straight from Finder). Run `npm install` in the repo root first.
cd "$(dirname "$0")" && ../../../node_modules/.bin/esbuild src/main.js --bundle --format=iife --minify --charset=utf8 --outfile=dist/samples.js
../../../node_modules/.bin/esbuild src/cast.js --bundle --format=iife --minify --charset=utf8 --outfile=dist/cast.js

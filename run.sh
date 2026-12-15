#!/bin/bash
# Local preview at http://localhost:4000 -- rebuilds on save.
# First time only:  bundle install
set -e
bundle exec jekyll serve --host 0.0.0.0 --livereload

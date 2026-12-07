#!/usr/bin/env bash
set -o errexit

cd backend
exec bash ./build.sh

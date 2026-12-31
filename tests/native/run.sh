#!/usr/bin/env bash
# JVM check of the production update state machine. Uses no network or Android SDK.
set -euo pipefail
cd "$(dirname "$0")"
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
java -m jdk.compiler/com.sun.tools.javac.Main -d "$work" \
  ../../mobile/Updates.java stubs/*.java Probe.java
java -Djava.io.tmpdir="$work" -cp "$work" uz.elmir.shabash.Probe

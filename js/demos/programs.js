// One small program per language. Each was run as shown, and `out` is what it printed.
export const PROGRAMS = [
  {
    group: "Automating audits",
    name: "Python",
    file: "roc_to_aoc.py",
    job: "Rolls ROC findings up to the AOC",
    stop: "card-data",
    cmd: "python roc_to_aoc.py",
    com: "#",
    code: `# Roll detailed ROC findings up to the AOC summary.
from collections import defaultdict

roc = {
    "3.4.1": "In Place",
    "3.5.1": "In Place",
    "8.3.6": "In Place",
    "8.6.1": "Not Applicable",
    "12.8.2": "In Place",
}

aoc = defaultdict(set)
for req, finding in roc.items():
    aoc[int(req.split(".")[0])].add(finding)

for req, findings in sorted(aoc.items()):
    print(f"Requirement {req}:", ", ".join(sorted(findings)))`,
    out: `Requirement 3: In Place
Requirement 8: In Place, Not Applicable
Requirement 12: In Place`,
  },
  {
    group: "Automating audits",
    name: "Bash",
    file: "find_pan.sh",
    job: "Finds card numbers in log files",
    stop: "software",
    cmd: "bash find_pan.sh",
    com: "#",
    code: `#!/usr/bin/env bash
# Look for card numbers left behind in log files.
grep -rnoE '\\b[0-9]{16}\\b' ./logs |
while IFS=: read -r file line pan; do
  echo "$file, line $line: \${pan:0:6}******\${pan: -4}"
done`,
    out: `./logs/app.log, line 3: 411111******1111
./logs/refunds.log, line 2: 555555******4444`,
  },
  {
    group: "Automating audits",
    name: "SQL",
    file: "stale_aocs.sql",
    job: "Lists providers with an old AOC",
    stop: "vendors",
    cmd: "mariadb -t dinner < stale_aocs.sql",
    com: "--",
    code: `-- Providers whose AOC is more than 12 months old.
SELECT name, aoc_date
FROM   providers
WHERE  handles_card_data = TRUE
  AND  aoc_date < CURDATE() - INTERVAL 12 MONTH
ORDER  BY aoc_date;`,
    out: `+-----------------+------------+
| name            | aoc_date   |
+-----------------+------------+
| Cloud host      | 2025-09-14 |
| Payment gateway | 2025-11-02 |
+-----------------+------------+`,
  },
  {
    group: "Automating audits",
    name: "Ruby",
    file: "findings.rb",
    job: "Pulls the serious findings from a Nessus scan",
    stop: "network",
    cmd: "ruby findings.rb scan.nessus",
    com: "#",
    code: `# List the high and critical findings in a Nessus export.
require 'rexml/document'

report = REXML::Document.new(File.read(ARGV[0]))

report.elements.each('//ReportItem') do |item|
  next if item.attributes['severity'].to_i < 3

  host = item.parent.attributes['name']
  port = item.attributes['port']
  puts "#{host}:#{port}  #{item.attributes['pluginName']}"
end`,
    out: `10.0.4.12:443  SSL Medium Strength Cipher Suites Supported (SWEET32)
10.0.4.20:8080  Apache Tomcat End of Life`,
  },
  {
    group: "Close to the machine",
    name: "C",
    file: "wipe.c",
    job: "Wipes a card number from memory",
    stop: "software",
    cmd: "gcc -O2 wipe.c && ./a.out",
    com: "/*",
    code: `#include <stdio.h>
#include <string.h>

/* A plain memset can be optimised away. This cannot. */
static void wipe(void *buf, size_t len)
{
    volatile unsigned char *p = buf;
    while (len--)
        *p++ = 0;
}

int main(void)
{
    char pan[17] = "4111111111111111";
    printf("before: %zu digits\\n", strlen(pan));
    wipe(pan, sizeof pan);
    printf("after:  %zu digits\\n", strlen(pan));
}`,
    out: `before: 16 digits
after:  0 digits`,
  },
  {
    group: "Close to the machine",
    name: "Assembly",
    file: "wipe.asm",
    job: "Does the same wipe in one instruction",
    stop: "software",
    cmd: "called from C on the same buffer",
    com: ";",
    code: `; The same wipe, for x86-64 Linux.
; rdi = buffer, rsi = length in bytes
global wipe
section .text
wipe:
    mov  rcx, rsi        ; how many bytes
    xor  eax, eax        ; write zeros
    cld                  ; move forwards
    rep  stosb           ; fill the buffer
    ret`,
    out: `before: 16 digits
after:  0 digits`,
  },
  {
    group: "Close to the machine",
    name: "Go",
    file: "tls_check.go",
    job: "Checks which TLS versions a server accepts",
    stop: "network",
    cmd: "go run tls_check.go localhost:9443",
    com: "//",
    code: `package main

import (
    "crypto/tls"
    "fmt"
    "os"
)

// Which TLS versions will this server still accept?
func main() {
    for v := uint16(tls.VersionTLS10); v <= tls.VersionTLS13; v++ {
        c, err := tls.Dial("tcp", os.Args[1], &tls.Config{
            MinVersion: v, MaxVersion: v,
            InsecureSkipVerify: true, // only the version matters
        })
        if err != nil {
            fmt.Println(tls.VersionName(v), "refused")
            continue
        }
        fmt.Println(tls.VersionName(v), "accepted")
        c.Close()
    }
}`,
    out: `TLS 1.0 refused
TLS 1.1 refused
TLS 1.2 accepted
TLS 1.3 accepted`,
  },
  {
    group: "On the web",
    name: "JavaScript",
    file: "mask.js",
    job: "Masks a card number on screen",
    stop: "card-data",
    cmd: "node mask.js",
    com: "//",
    code: `// Show the first six and last four digits, and no more.
const mask = pan => pan.replace(
  /^(\\d{6})(\\d+)(\\d{4})$/,
  (_, first, middle, last) =>
    first + '•'.repeat(middle.length) + last
);

console.log(mask('4111111111111111'));`,
    out: `411111••••••1111`,
  },
  {
    group: "On the web",
    name: "Node.js",
    file: "sign.mjs",
    job: "Signs a sale and catches a forgery",
    stop: "ledger",
    cmd: "node sign.mjs",
    com: "//",
    code: `// Sign a sale, then try to pass off a cheaper one.
import { generateKeyPairSync, sign, verify } from 'node:crypto';

const { privateKey, publicKey } =
  generateKeyPairSync('ec', { namedCurve: 'P-256' });

const sale   = Buffer.from('Dinner for two, 6200');
const forged = Buffer.from('Dinner for two, 620');
const sig = sign('sha256', sale, privateKey);

console.log('real:  ', verify('sha256', sale, publicKey, sig));
console.log('forged:', verify('sha256', forged, publicKey, sig));`,
    out: `real:   true
forged: false`,
  },
  {
    group: "On the web",
    name: "React",
    file: "Consent.jsx",
    job: "Lets a guest withdraw consent",
    stop: "privacy",
    cmd: "rendered with purpose=\"marketing\"",
    com: "//",
    code: `import { useState } from 'react';

// Withdrawing consent takes one click, the same as giving it.
export function Consent({ purpose, onWithdraw }) {
  const [given, setGiven] = useState(true);

  if (!given) return <p>Consent for {purpose} withdrawn</p>;

  const withdraw = () => {
    setGiven(false);
    onWithdraw(purpose);
  };
  return <button onClick={withdraw}>Withdraw {purpose}</button>;
}`,
    out: `<button>Withdraw marketing</button>
after one click:
<p>Consent for marketing withdrawn</p>`,
  },
  {
    group: "On the web",
    name: "PHP",
    file: "callback.php",
    job: "Rejects a forged payment message",
    stop: "network",
    cmd: "php callback.php",
    com: "//",
    code: `<?php
// Is this payment message really from the gateway?
function genuine(string $body, string $mac, string $key): bool
{
    $expected = hash_hmac('sha256', $body, $key);
    return hash_equals($expected, $mac);
}

$key = random_bytes(32);
$mac = hash_hmac('sha256', 'table=4&amount=6200', $key);

var_dump(genuine('table=4&amount=6200', $mac, $key));
var_dump(genuine('table=4&amount=620', $mac, $key));`,
    out: `bool(true)
bool(false)`,
  },
  {
    group: "On a blockchain",
    name: "Solidity",
    file: "Seal.sol",
    job: "Seals the ledger so it cannot be swapped",
    stop: "ledger",
    cmd: "run on a local Ethereum VM",
    com: "//",
    code: `// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// Records the ledger's root once, so it cannot be swapped later.
contract Seal {
    mapping(uint256 day => bytes32 root) public roots;

    function seal(uint256 day, bytes32 root) external {
        require(roots[day] == 0, "already sealed");
        roots[day] = root;
    }
}`,
    out: `seal(20261231, root)         ok
seal(20261231, other root)   reverted: already sealed`,
  },
];

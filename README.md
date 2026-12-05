<p><img src="assets/dnsfix-wordmark.svg" alt="DNSFix™: Your domain, checked and fixed." width="320"></p>

# DNSFix™ DNS record check

Checks your DNS config file in every pull request, so a bad record never goes live. It is read-only and never changes your DNS.

It catches:
- two SPF records;
- SPF over 10 lookups;
- DMARC weakened or missing;
- dangling CNAMEs;
- MX and CAA mistakes;
- CNAME clashes.

## Use it

```yaml
# .github/workflows/dns.yml
on: { pull_request: { paths: ["dns/**"] }, push: { branches: [main], paths: ["dns/**"] } }
permissions: { contents: read, pull-requests: write }
jobs:
  dns:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: dnsfixhq/dnsfix-check-action@v1
        env: { GITHUB_TOKEN: "${{ secrets.GITHUB_TOKEN }}" }
        with:
          api-key: ${{ secrets.DNSFIX_API_KEY }}
          domain: example.com
          file: dns/example.com.zone
          save: ${{ github.event_name == 'push' }}
```

**Formats:**
- zone file;
- OctoDNS YAML;
- DNSControl `dnsconfig.js`;
- Terraform (`cloudflare_record`, `aws_route53_record`, `google_dns_record_set`).

**API key:** make one in DNSFix™ under Settings > API, then store it as the repository secret `DNSFIX_API_KEY`. The key goes only to the DNSFix™ API, and it is masked in logs.

Want to check a live domain without setting anything up? Run the free check at [dnsfix.com](https://dnsfix.com).

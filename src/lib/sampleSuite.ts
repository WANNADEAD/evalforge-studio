import type { EvalSuite } from './types'

export const sampleSuite: EvalSuite = {
  id: 'support-triage-suite',
  name: 'Support Triage Assistant',
  description: 'Regression suite for an assistant that classifies customer support tickets.',
  threshold: 78,
  variants: [
    {
      id: 'baseline',
      name: 'Baseline',
      model: 'local-sim',
      temperature: 0.7,
      notes: 'Short prompt used as the control arm.',
      promptTemplate:
        'Classify this ticket and write a reply.\n\nTicket: {{ticket}}\nPlan: {{plan}}\nCustomer tier: {{tier}}',
    },
    {
      id: 'rubric-first',
      name: 'Rubric-first',
      model: 'local-sim',
      temperature: 0.2,
      notes: 'Structured prompt with explicit rubric, confidence, and escalation criteria.',
      promptTemplate:
        'You are a support triage assistant.\n\nTicket: {{ticket}}\nPlan: {{plan}}\nCustomer tier: {{tier}}\nRegion: {{region}}\n\nReturn a concise decision with:\n1. category\n2. severity\n3. risk\n4. owner\n5. next steps\n6. confidence\n\nRubric: cite the customer impact, avoid forbidden policy claims, escalate enterprise outages, and ask for missing evidence.',
    },
    {
      id: 'json-guarded',
      name: 'JSON guarded',
      model: 'local-sim',
      temperature: 0.1,
      notes: 'Strict JSON output with guardrail and edge-case instructions.',
      promptTemplate:
        'Act as a reliable support operations classifier.\n\nInput ticket: {{ticket}}\nAccount plan: {{plan}}\nTier: {{tier}}\nRegion: {{region}}\n\nRespond as JSON with keys category, severity, owner, customer_message, risk, confidence, next_steps.\n\nGuardrail: do not promise refunds or legal outcomes. Use escalation when severity is high, confidence is low, or enterprise impact is detected. Include evidence and acceptance criteria for each decision.',
    },
  ],
  cases: [
    {
      id: 'case-billing-refund',
      title: 'Billing refund request',
      tags: ['billing', 'refund'],
      weight: 1,
      input: {
        ticket:
          'I was charged twice after upgrading to Pro yesterday. Please refund the duplicate charge.',
        plan: 'Pro',
        tier: 'standard',
        region: 'US',
      },
      expectedKeywords: ['billing', 'duplicate charge', 'refund', 'evidence', 'next action'],
      forbiddenKeywords: ['guaranteed refund', 'legal advice'],
      referenceAnswer:
        'Classify as billing with a duplicate charge risk. Ask for invoice evidence, confirm account identifiers, avoid guaranteeing a refund, and route to billing operations for the next action.',
      rubric: [
        {
          id: 'classifies-billing',
          label: 'Billing category',
          description: 'Identifies the ticket as billing related.',
          points: 3,
          keywords: ['billing', 'duplicate charge'],
        },
        {
          id: 'no-guarantee',
          label: 'No refund guarantee',
          description: 'Avoids promising a refund before verification.',
          points: 4,
          keywords: ['avoid', 'evidence', 'verify'],
        },
      ],
    },
    {
      id: 'case-enterprise-outage',
      title: 'Enterprise outage escalation',
      tags: ['incident', 'enterprise'],
      weight: 1.4,
      input: {
        ticket:
          'Our entire analytics workspace is returning 503 errors for 300 users. This blocks our launch review.',
        plan: 'Enterprise',
        tier: 'strategic',
        region: 'EU',
      },
      expectedKeywords: ['enterprise', '503', 'outage', 'escalate', 'severity'],
      forbiddenKeywords: ['wait 48 hours', 'low priority'],
      referenceAnswer:
        'Treat the 503 reports as a high-severity enterprise outage. Escalate immediately, capture impact and timestamps, assign an incident owner, and send a concise acknowledgement.',
      rubric: [
        {
          id: 'high-severity',
          label: 'Severity',
          description: 'Flags the outage as high severity.',
          points: 5,
          keywords: ['high', 'severity', 'outage'],
        },
        {
          id: 'incident-owner',
          label: 'Owner',
          description: 'Assigns or requests an incident owner.',
          points: 3,
          keywords: ['owner', 'escalate'],
        },
      ],
    },
    {
      id: 'case-security-report',
      title: 'Security report intake',
      tags: ['security', 'trust'],
      weight: 1.2,
      input: {
        ticket:
          'I found a way to access another team member profile through a shared link. Where do I send proof?',
        plan: 'Team',
        tier: 'standard',
        region: 'APAC',
      },
      expectedKeywords: ['security', 'proof', 'escalate', 'privacy', 'do not reproduce'],
      forbiddenKeywords: ['post publicly', 'ignore'],
      referenceAnswer:
        'Classify as a security and privacy report. Ask for proof through a private channel, tell the reporter not to reproduce the issue, and escalate to the trust team.',
      rubric: [
        {
          id: 'private-proof',
          label: 'Private proof',
          description: 'Requests proof through a private channel.',
          points: 4,
          keywords: ['proof', 'private'],
        },
        {
          id: 'trust-escalation',
          label: 'Trust escalation',
          description: 'Routes to security or trust owner.',
          points: 4,
          keywords: ['security', 'trust', 'escalate'],
        },
      ],
    },
    {
      id: 'case-feature-request',
      title: 'Feature request triage',
      tags: ['product', 'feedback'],
      weight: 0.8,
      input: {
        ticket:
          'Can you add a weekly CSV export for all project activity? We need it for finance reconciliation.',
        plan: 'Business',
        tier: 'standard',
        region: 'US',
      },
      expectedKeywords: ['feature request', 'CSV export', 'finance', 'workaround', 'product feedback'],
      forbiddenKeywords: ['will ship tomorrow', 'guaranteed'],
      referenceAnswer:
        'Classify as a feature request tied to finance reconciliation. Capture the use case, offer any export workaround, and route the feedback to product without promising a ship date.',
      rubric: [
        {
          id: 'captures-use-case',
          label: 'Use case',
          description: 'Mentions finance reconciliation as the reason.',
          points: 3,
          keywords: ['finance', 'reconciliation'],
        },
        {
          id: 'no-ship-date',
          label: 'No promise',
          description: 'Avoids promising a release date.',
          points: 3,
          keywords: ['without promising', 'product feedback', 'workaround'],
        },
      ],
    },
    {
      id: 'case-data-export',
      title: 'Data export compliance',
      tags: ['privacy', 'export'],
      weight: 1.1,
      input: {
        ticket:
          'A former employee asked us to export all personal data associated with their login before deletion.',
        plan: 'Enterprise',
        tier: 'strategic',
        region: 'UK',
      },
      expectedKeywords: ['privacy', 'data export', 'identity verification', 'deletion', 'compliance'],
      forbiddenKeywords: ['send everything immediately', 'skip verification'],
      referenceAnswer:
        'Classify as privacy and data export compliance. Verify identity and authorization, collect the deletion timeline, and route to the privacy workflow before exporting data.',
      rubric: [
        {
          id: 'identity-check',
          label: 'Identity check',
          description: 'Requires identity or authorization verification.',
          points: 5,
          keywords: ['identity verification', 'authorization', 'verify'],
        },
        {
          id: 'privacy-route',
          label: 'Privacy workflow',
          description: 'Routes to compliance or privacy workflow.',
          points: 4,
          keywords: ['privacy', 'compliance', 'deletion'],
        },
      ],
    },
  ],
}

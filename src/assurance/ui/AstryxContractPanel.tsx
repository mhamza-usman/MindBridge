"use client";

/**
 * PROTOTYPE: Astryx (meta/astryx) rebuild of the contract table panel.
 * Mounted in AssuranceShell's contract view behind ?astryx=1.
 * Same data and honesty rules as the hand-rolled table: null/missing
 * evidence shows "Not in dataset", DERIVED limits show provenance on hover.
 */
import '@astryxdesign/core/astryx.css';
import { Table, TableHeader, TableBody, TableRow, TableCell, TableHeaderCell, Badge } from '@astryxdesign/core';
import type { Assumption, Contract, ContractCheckResult } from '../domain/types';

// limitNote exists on the coverage branch; tolerate its absence here.
type AssumptionRow = Assumption & { limitNote?: string };

interface Props {
  contract: Contract;
  checks: Record<string, ContractCheckResult>;
  alertFocus: string | null;
}

const STATUS_BADGE: Record<string, { variant: 'success' | 'warning' | 'error' | 'neutral'; label: string }> = {
  ok: { variant: 'success', label: 'Within limit' },
  warn: { variant: 'warning', label: 'Watch' },
  bad: { variant: 'error', label: 'Violated' },
  unk: { variant: 'neutral', label: 'No data' }
};

export default function AstryxContractPanel({ contract, checks, alertFocus }: Props) {
  return (
    <Table density="compact" dividers="rows" hasHover>
      <TableHeader>
        <TableRow>
          <TableHeaderCell>Assumption</TableHeaderCell>
          <TableHeaderCell>Limit</TableHeaderCell>
          <TableHeaderCell>Now</TableHeaderCell>
          <TableHeaderCell>Status</TableHeaderCell>
        </TableRow>
      </TableHeader>
      <TableBody>
        {contract.assumptions.map((a0) => {
          const a = a0 as AssumptionRow;
          const result = checks[a.id];
          const inDataset = a.inDataset !== false;
          const status = inDataset ? (result?.status ?? 'unk') : 'unk';
          const val = inDataset ? (result?.value ?? 'Not in dataset') : 'Not in dataset';
          const badge = STATUS_BADGE[status] ?? STATUS_BADGE.unk;
          const focused = alertFocus === a.id;
          return (
            <TableRow key={a.id} style={focused ? { background: 'rgba(196,22,42,0.08)' } : undefined}>
              <TableCell>{a.label}</TableCell>
              <TableCell>
                <span title={a.limitNote}>{a.limit}{a.limitNote ? ' · DERIVED' : ''}</span>
              </TableCell>
              <TableCell>{val}</TableCell>
              <TableCell>
                <Badge variant={badge.variant} label={!inDataset ? 'Not in dataset' : badge.label} />
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}

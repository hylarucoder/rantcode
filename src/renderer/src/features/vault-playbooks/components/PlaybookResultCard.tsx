/**
 * PlaybookResultCard Component
 *
 * Renders structured Playbook results (e.g., Code Review)
 */

import { useState } from 'react'
import { ChevronDown, ChevronRight, FileCode, AlertCircle, AlertTriangle, Info, CheckCircle2 } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import type { CodeReviewResult, CodeReviewIssue } from '@shared/playbooks'

// Severity icons and colors
const SEVERITY_CONFIG = {
    critical: { icon: AlertCircle, color: 'text-red-500', bg: 'bg-red-500/10', label: 'Critical' },
    high: { icon: AlertTriangle, color: 'text-orange-500', bg: 'bg-orange-500/10', label: 'High' },
    medium: { icon: Info, color: 'text-yellow-500', bg: 'bg-yellow-500/10', label: 'Medium' },
    low: { icon: CheckCircle2, color: 'text-green-500', bg: 'bg-green-500/10', label: 'Low' }
}

function IssueCard({ issue }: { issue: CodeReviewIssue }) {
    const [expanded, setExpanded] = useState(false)
    const config = SEVERITY_CONFIG[issue.severity]
    const Icon = config.icon

    return (
        <div
            className={cn(
                'rounded-md border border-border/50 p-2 transition-colors',
                config.bg
            )}
        >
            <button
                type="button"
                onClick={() => setExpanded(!expanded)}
                className="flex w-full items-start gap-2 text-left"
            >
                <Icon className={cn('h-4 w-4 mt-0.5 shrink-0', config.color)} />
                <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 text-xs">
                        <span className={cn('font-medium', config.color)}>[{issue.category}]</span>
                        <span className="font-mono text-muted-foreground">
                            {issue.file}{issue.line ? `:${issue.line}` : ''}
                        </span>
                    </div>
                    <p className="mt-0.5 text-sm">{issue.description}</p>
                </div>
                {issue.suggestion && (
                    expanded ? (
                        <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
                    ) : (
                        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                    )
                )}
            </button>
            {expanded && issue.suggestion && (
                <div className="mt-2 ml-6 rounded bg-background/50 p-2 text-xs">
                    <span className="font-medium text-primary">Suggestion:</span>{' '}
                    {issue.suggestion}
                </div>
            )}
        </div>
    )
}

function SeveritySection({
    severity,
    issues
}: {
    severity: 'critical' | 'high' | 'medium' | 'low'
    issues: CodeReviewIssue[]
}) {
    const [collapsed, setCollapsed] = useState(false)
    const config = SEVERITY_CONFIG[severity]
    const Icon = config.icon

    if (issues.length === 0) return null

    return (
        <div className="space-y-2">
            <button
                type="button"
                onClick={() => setCollapsed(!collapsed)}
                className="flex w-full items-center gap-2 text-sm font-medium"
            >
                {collapsed ? (
                    <ChevronRight className="h-4 w-4" />
                ) : (
                    <ChevronDown className="h-4 w-4" />
                )}
                <Icon className={cn('h-4 w-4', config.color)} />
                <span>{config.label}</span>
                <span className="text-muted-foreground">({issues.length})</span>
            </button>
            {!collapsed && (
                <div className="ml-4 space-y-2">
                    {issues.map((issue, idx) => (
                        <IssueCard key={`${issue.file}-${issue.line ?? idx}`} issue={issue} />
                    ))}
                </div>
            )}
        </div>
    )
}

interface CodeReviewResultCardProps {
    result: CodeReviewResult
    className?: string
}

export function CodeReviewResultCard({ result, className }: CodeReviewResultCardProps) {
    const issuesBySeverity = {
        critical: result.issues.filter((i) => i.severity === 'critical'),
        high: result.issues.filter((i) => i.severity === 'high'),
        medium: result.issues.filter((i) => i.severity === 'medium'),
        low: result.issues.filter((i) => i.severity === 'low')
    }

    // Score color
    const scoreColor =
        result.overallScore >= 80
            ? 'text-green-500'
            : result.overallScore >= 60
                ? 'text-yellow-500'
                : result.overallScore >= 40
                    ? 'text-orange-500'
                    : 'text-red-500'

    return (
        <Card className={cn('p-4 space-y-4', className)}>
            {/* Header with score */}
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <FileCode className="h-5 w-5 text-primary" />
                    <h3 className="font-semibold">Code Review Results</h3>
                </div>
                <div className="flex items-center gap-2">
                    <span className="text-sm text-muted-foreground">Score:</span>
                    <span className={cn('text-2xl font-bold', scoreColor)}>
                        {result.overallScore}
                    </span>
                    <span className="text-sm text-muted-foreground">/100</span>
                </div>
            </div>

            {/* Summary */}
            <div className="rounded-md bg-muted/50 p-3 text-sm">
                <p>{result.summary}</p>
            </div>

            {/* Issues by severity */}
            <div className="space-y-3">
                <div className="text-xs font-medium uppercase text-muted-foreground">
                    Issues ({result.issues.length})
                </div>
                <SeveritySection severity="critical" issues={issuesBySeverity.critical} />
                <SeveritySection severity="high" issues={issuesBySeverity.high} />
                <SeveritySection severity="medium" issues={issuesBySeverity.medium} />
                <SeveritySection severity="low" issues={issuesBySeverity.low} />
                {result.issues.length === 0 && (
                    <div className="text-sm text-muted-foreground text-center py-4">
                        No issues found!
                    </div>
                )}
            </div>
        </Card>
    )
}

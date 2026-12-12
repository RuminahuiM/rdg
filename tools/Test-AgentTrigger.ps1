<#
.SYNOPSIS
    Decides whether the AI maintenance agent may run for a GitHub event.

.DESCRIPTION
    The agent (.github/workflows/auto-maintain.yml) runs only when the maintainer labels one of
    the maintainer's own issues with auto-maintain. Everything else is refused: other events
    (comments, mentions, pushes), other labels, issues written by someone else, a label set by
    someone else, closed issues. GitHub logins are compared without regard to case, as GitHub
    does.

    Returns an object with Run (bool) and Reason. With -GitHubOutput the result is also written
    as run=true|false and reason=... for the next job.

.PARAMETER EventPath
    The event payload (GITHUB_EVENT_PATH).

.PARAMETER EventName
    The event name (GITHUB_EVENT_NAME).

.PARAMETER Maintainer
    Login of the maintainer: the only person who may start the agent.

.PARAMETER Label
    The trigger label. Default: auto-maintain.

.PARAMETER GitHubOutput
    Optional path of GITHUB_OUTPUT.

.EXAMPLE
    ./tools/Test-AgentTrigger.ps1 -EventPath $env:GITHUB_EVENT_PATH -EventName $env:GITHUB_EVENT_NAME -Maintainer octocat
#>
[CmdletBinding()]
[OutputType([pscustomobject])]
param(
    [Parameter(Mandatory)] [string] $EventPath,
    [Parameter(Mandatory)] [string] $EventName,
    [Parameter(Mandatory)] [string] $Maintainer,
    [string] $Label = 'auto-maintain',
    [string] $GitHubOutput
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

function Get-Value {
    param([object] $Object, [string[]] $Path)
    $current = $Object
    foreach ($name in $Path) {
        if ($null -eq $current -or -not ($current.PSObject.Properties.Name -contains $name)) { return $null }
        $current = $current.$name
    }
    $current
}

function Get-Decision {
    param([string] $EventPath, [string] $EventName, [string] $Maintainer, [string] $Label)
    if ($EventName -ne 'issues') { return @($false, "event '$EventName' does not start the agent") }

    $payload = Get-Content -LiteralPath $EventPath -Raw | ConvertFrom-Json
    $action = Get-Value $payload 'action'
    $labelName = Get-Value $payload 'label', 'name'
    $author = Get-Value $payload 'issue', 'user', 'login'
    $labelSetBy = Get-Value $payload 'sender', 'login'
    $state = Get-Value $payload 'issue', 'state'
    $pullRequest = Get-Value $payload 'issue', 'pull_request'

    if ($action -ne 'labeled') { return @($false, "issue action '$action' does not start the agent") }
    if ($labelName -ne $Label) { return @($false, "label '$labelName' is not '$Label'") }
    if ($null -ne $pullRequest) { return @($false, 'the label was set on a pull request, not an issue') }
    if ($state -ne 'open') { return @($false, "the issue is '$state', not open") }
    if ($author -ne $Maintainer) { return @($false, "the issue was written by '$author', not by the maintainer") }
    if ($labelSetBy -ne $Maintainer) { return @($false, "the label was set by '$labelSetBy', not by the maintainer") }
    @($true, "the maintainer labelled issue #$(Get-Value $payload 'issue', 'number') with '$Label'")
}

$run, $reason = Get-Decision -EventPath $EventPath -EventName $EventName -Maintainer $Maintainer -Label $Label
if ($GitHubOutput) {
    Add-Content -LiteralPath $GitHubOutput -Value "run=$($run.ToString().ToLowerInvariant())"
    Add-Content -LiteralPath $GitHubOutput -Value "reason=$reason"
}
[pscustomobject]@{ Run = $run; Reason = $reason }

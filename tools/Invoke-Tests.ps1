#Requires -Version 7.4
<#
.SYNOPSIS
    Runs the Pester tests like the "engine" job in CI.
.DESCRIPTION
    Same test folders as CI, so a change can be checked locally before a push; the AI
    maintenance agent uses this script too. Installs the pinned Pester version for the current
    user if it is missing. -Path narrows the run to some folders or files (without coverage).
    Exits with code 1 when a test fails.
.EXAMPLE
    ./tools/Invoke-Tests.ps1
.EXAMPLE
    ./tools/Invoke-Tests.ps1 -Path ./tests/DgEngine
#>
[CmdletBinding()]
param(
    # Test folders or files. Defaults to every folder CI runs.
    [string[]] $Path
)

$ErrorActionPreference = 'Stop'
# renovate: datasource=nuget registryUrl=https://www.powershellgallery.com/api/v2 depName=Pester
$pesterVersion = '5.7.1'

if (-not (Get-Module -ListAvailable -Name Pester | Where-Object Version -EQ $pesterVersion)) {
    Write-Information -MessageData "Installing Pester $pesterVersion" -InformationAction Continue
    Install-Module -Name Pester -RequiredVersion $pesterVersion -Scope CurrentUser -Force
}
Import-Module -Name Pester -RequiredVersion $pesterVersion

$root = Resolve-Path -Path (Join-Path -Path $PSScriptRoot -ChildPath '..')
$config = New-PesterConfiguration
$config.Run.Exit = $true
$config.Output.Verbosity = 'Detailed'
if ($Path) {
    $config.Run.Path = $Path
} else {
    $config.Run.Path = @('tests/DgEngine', 'tests/Runbooks', 'tests/Api', 'tests/Bootstrap', 'tests/Deploy', 'tests/Tools') |
        ForEach-Object { Join-Path -Path $root -ChildPath $_ }
    $config.CodeCoverage.Enabled = $true
    $config.CodeCoverage.Path = @('src/DgEngine', 'src/Api/Modules/DgApi') | ForEach-Object { Join-Path -Path $root -ChildPath $_ }
    $config.CodeCoverage.CoveragePercentTarget = 80
}
Invoke-Pester -Configuration $config

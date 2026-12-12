BeforeAll {
    $script:Gate = Join-Path $PSScriptRoot '../../tools/Test-AgentTrigger.ps1'

    function Write-TestEvent {
        param(
            [string] $Action = 'labeled',
            [string] $Label = 'auto-maintain',
            [string] $Author = 'maintainer',
            [string] $LabelSetBy = 'maintainer',
            [string] $State = 'open',
            [switch] $PullRequest
        )
        $issue = [ordered]@{ number = 7; state = $State; user = @{ login = $Author; type = 'User' } }
        if ($PullRequest) { $issue.pull_request = @{ url = 'https://api.github.com/repos/o/r/pulls/7' } }
        $payload = [ordered]@{ action = $Action; issue = $issue; sender = @{ login = $LabelSetBy } }
        if ($Label) { $payload.label = @{ name = $Label } }
        $path = Join-Path $TestDrive "event-$([guid]::NewGuid()).json"
        $payload | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath $path
        $path
    }

    function Invoke-Gate {
        param([string] $EventPath, [string] $EventName = 'issues')
        & $script:Gate -EventPath $EventPath -EventName $EventName -Maintainer 'Maintainer'
    }
}

Describe 'Test-AgentTrigger' {
    It 'runs when the maintainer labels their own open issue' {
        $result = Invoke-Gate (Write-TestEvent)
        $result.Run | Should -BeTrue
        $result.Reason | Should -BeLike '*#7*'
    }

    It 'compares logins without regard to case' {
        (Invoke-Gate (Write-TestEvent -Author 'MAINTAINER' -LabelSetBy 'maintainer')).Run | Should -BeTrue
    }

    It 'skips an issue written by someone else, even if the maintainer sets the label' {
        $result = Invoke-Gate (Write-TestEvent -Author 'stranger')
        $result.Run | Should -BeFalse
        $result.Reason | Should -BeLike "*written by 'stranger'*"
    }

    It 'skips when someone else sets the label' {
        $result = Invoke-Gate (Write-TestEvent -LabelSetBy 'stranger')
        $result.Run | Should -BeFalse
        $result.Reason | Should -BeLike "*set by 'stranger'*"
    }

    It 'skips another label' {
        (Invoke-Gate (Write-TestEvent -Label 'bug')).Run | Should -BeFalse
    }

    It 'skips other issue actions such as opened' {
        (Invoke-Gate (Write-TestEvent -Action 'opened')).Run | Should -BeFalse
    }

    It 'skips other events such as comments' {
        $result = Invoke-Gate (Write-TestEvent) -EventName 'issue_comment'
        $result.Run | Should -BeFalse
        $result.Reason | Should -BeLike "*issue_comment*"
    }

    It 'skips closed issues' {
        (Invoke-Gate (Write-TestEvent -State 'closed')).Run | Should -BeFalse
    }

    It 'skips pull requests' {
        (Invoke-Gate (Write-TestEvent -PullRequest)).Run | Should -BeFalse
    }

    It 'writes the decision for the next job' {
        $output = Join-Path $TestDrive 'github-output.txt'
        $null = & $script:Gate -EventPath (Write-TestEvent -LabelSetBy 'stranger') -EventName 'issues' -Maintainer 'maintainer' -GitHubOutput $output
        $lines = Get-Content -LiteralPath $output
        $lines | Should -Contain 'run=false'
        ($lines | Where-Object { $_ -like 'reason=*' }) | Should -BeLike "*stranger*"
    }
}

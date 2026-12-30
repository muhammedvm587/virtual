param(
    [ValidateSet('Check','Allow','Remove')][string]$Mode = 'Check',
    [string]$NodeProgram = (Get-Command node.exe -CommandType Application -ErrorAction Stop | Select-Object -First 1 -ExpandProperty Source)
)
$ErrorActionPreference = 'Stop'
$nodePath = (Get-Item -LiteralPath $NodeProgram).FullName
if ([IO.Path]::GetFileName($nodePath) -ne 'node.exe' -or $nodePath.Contains('"')) {
    throw 'Select the installed Node.js executable.'
}
$isAdmin = [Security.Principal.WindowsPrincipal]::new([Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if ($Mode -ne 'Check' -and !$isAdmin) {
    $arguments = '-NoProfile -NonInteractive -File "' + $PSCommandPath + '" -Mode ' + $Mode + ' -NodeProgram "' + $nodePath + '"'
    $process = Start-Process -FilePath "$PSHOME\powershell.exe" -ArgumentList $arguments -Verb RunAs -WindowStyle Hidden -Wait -PassThru
    if ($process.ExitCode -ne 0) {
        throw 'Windows could not update the campus rule. Run this command in an administrator PowerShell window to see details.'
    }
    Write-Output "Campus network action completed ($Mode)."
    exit 0
}
$allowId = 'DarulFalah-Campus-Private-8061'
$guardId = 'DarulFalah-Campus-Private-8061-OtherNetworks'
$subnet = '192.168.18.0/24'
$allowed = Get-NetFirewallRule -Name $allowId -PolicyStore PersistentStore -ErrorAction SilentlyContinue
$guard = Get-NetFirewallRule -Name $guardId -PolicyStore PersistentStore -ErrorAction SilentlyContinue
$blocked = @(Get-NetFirewallRule -Name 'TCP Query User*' -PolicyStore PersistentStore -ErrorAction SilentlyContinue | Where-Object {
    $_.Action -eq 'Block' -and $_.Enabled -eq 'True' -and $_.Direction -eq 'Inbound' -and
    $_.Profile -eq 'Private' -and ($_.Name -like 'TCP Query User{*}*') -and
    ($_ | Get-NetFirewallApplicationFilter).Program -eq $nodePath
})
if ($blocked.Count -gt 1) { throw 'Multiple Node.js block rules require manual review.' }
$block = $blocked | Select-Object -First 1
$ports = if ($block) { $block | Get-NetFirewallPortFilter }
$allPorts = $ports -and $ports.Protocol -eq 'TCP' -and ($ports.LocalPort -join ',') -eq 'Any'
$limited = $ports -and $ports.Protocol -eq 'TCP' -and (($ports.LocalPort | Sort-Object) -join ',') -eq '1-8060,8062-65535'
if ($Mode -eq 'Check') {
    [pscustomobject]@{ PrivateRule=[bool]$allowed; OriginalBlock=[bool]$allPorts; PortException=[bool]$limited; OutsideBlock=[bool]$guard } | ConvertTo-Json -Compress
    exit 0
}
foreach ($item in @($allowed,$guard)) {
    if ($item -and ($item | Get-NetFirewallApplicationFilter).Program -ne $nodePath) {
        throw 'An existing campus rule belongs to a different Node.js installation.'
    }
}
if ($Mode -eq 'Remove') {
    if ($guard -and $limited) { $block | Set-NetFirewallRule -Protocol TCP -LocalPort Any }
    if ($allowed) { $allowed | Remove-NetFirewallRule }
    if ($guard) { $guard | Remove-NetFirewallRule }
    exit 0
}
if ($allowed -and (!$block -or ($limited -and $guard))) { exit 0 }
if ($allowed -or $guard -or ($block -and !$allPorts)) { throw 'Existing custom rule requires review.' }
$local = Get-NetIPAddress -AddressFamily IPv4 | Where-Object {
    $_.IPAddress -like '192.168.18.*' -and $_.PrefixLength -eq 24 -and
    (Get-NetConnectionProfile -InterfaceIndex $_.InterfaceIndex -ErrorAction SilentlyContinue).NetworkCategory -eq 'Private'
}
if (!$local) { throw 'Connect to the private 192.168.18.x network first.' }
$filters = @{Program=$nodePath; Direction='Inbound'; Profile='Private'; Protocol='TCP'; LocalPort='8061'; PolicyStore='PersistentStore'}
$newGuard = $null
$newAllow = $null
try {
    if ($allPorts) {
        # Keep the existing block for every other private TCP port and
        # explicitly block remote addresses outside the campus subnet.
        $outside = @('0.0.0.1-192.168.17.255','192.168.19.0-255.255.255.254','::1-ffff:ffff:ffff:ffff:ffff:ffff:ffff:fffe')
        $newGuard = New-NetFirewallRule @filters -Name $guardId -DisplayName 'Darul Falah - block outside campus' -Action Block -RemoteAddress $outside
    }
    $newAllow = New-NetFirewallRule @filters -Name $allowId -DisplayName 'Darul Falah - private campus visitors' -Action Allow -LocalAddress $subnet -RemoteAddress $subnet
    if ($allPorts) { $block | Set-NetFirewallRule -Protocol TCP -LocalPort '1-8060','8062-65535' }
} catch {
    if ($newAllow) { $newAllow | Remove-NetFirewallRule }
    if ($newGuard) { $newGuard | Remove-NetFirewallRule }
    throw
}

param([string]$Hidden)
Add-Type -ReferencedAssemblies System.Windows.Forms, System.Drawing, System.Core, UIAutomationClient, UIAutomationTypes, WindowsBase -TypeDefinition (Get-Content -Raw "$PSScriptRoot\win.cs")
[Win]::Run($Hidden)

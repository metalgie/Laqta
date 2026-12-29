// The Windows half of the real-run test. It reads one command a line and answers with one line.
// It only ever reports on Laqta's own windows and on the test pattern it draws itself.
using System; using System.Collections.Generic; using System.Diagnostics; using System.Drawing; using System.Linq;
using System.Runtime.InteropServices; using System.Text; using System.Threading; using System.Windows.Automation; using System.Windows.Forms;
public static class Win {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
  [StructLayout(LayoutKind.Sequential)] public struct POINT { public int X, Y; }
  [StructLayout(LayoutKind.Sequential)] struct LAST { public uint size, time; }
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)] struct STARTUP { public int cb; public string r, desktop, title; public int x, y, w, h, cx, cy, fill, flags; public short show, cb2; public IntPtr r2, i, o, e; }
  [StructLayout(LayoutKind.Sequential)] struct PROC { public IntPtr p, t; public int pid, tid; }
  delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc f, IntPtr l);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindow(string c, string t);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] static extern bool GetWindowDisplayAffinity(IntPtr h, out uint a);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll", SetLastError = true)] static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] static extern bool GetCursorPos(out POINT p);
  [DllImport("user32.dll")] static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] static extern bool GetLastInputInfo(ref LAST l);
  [DllImport("user32.dll")] static extern IntPtr SetThreadDpiAwarenessContext(IntPtr c);
  [DllImport("user32.dll", EntryPoint = "CreateDesktopW", CharSet = CharSet.Unicode, SetLastError = true)] static extern IntPtr CreateDesktop(string n, IntPtr d, IntPtr m, uint f, uint a, IntPtr s);
  [DllImport("user32.dll", SetLastError = true)] static extern bool SetThreadDesktop(IntPtr d);
  [DllImport("user32.dll")] static extern IntPtr GetDC(IntPtr h);
  [DllImport("user32.dll")] static extern int ReleaseDC(IntPtr h, IntPtr dc);
  [DllImport("gdi32.dll")] static extern uint GetPixel(IntPtr dc, int x, int y);
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)] static extern bool CreateProcess(string a, StringBuilder c, IntPtr pa, IntPtr ta, bool inh, uint f, IntPtr env, string dir, ref STARTUP s, out PROC p);

  static string desktop; static IntPtr hiddenDesktop; static Form pattern;
  [DllImport("user32.dll")] static extern IntPtr GetThreadDesktop(uint t); [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern bool GetUserObjectInformation(IntPtr h, int i, StringBuilder s, int n, out int need);
  static string Where() { var s = new StringBuilder(200); int need; GetUserObjectInformation(GetThreadDesktop(GetCurrentThreadId()), 2, s, 400, out need); return s.ToString(); }
  static bool Hide() { return desktop == null || (SetThreadDesktop(hiddenDesktop) && Where() == desktop); } static IntPtr front; static POINT mouse; static int laqta;
  [DllImport("user32.dll")] static extern bool EnumChildWindows(IntPtr p, EnumProc f, IntPtr l);
  static IntPtr Inside() { var found = IntPtr.Zero; EnumChildWindows(FindWindow("Shell_TrayWnd", null), (h, l) => { if (Class(h) == "Windows.UI.Input.InputSite.WindowClass") found = h; return true; }, IntPtr.Zero); return found; }
  static string Text(IntPtr h) { var s = new StringBuilder(200); GetWindowText(h, s, 200); return s.ToString(); }
  static string Class(IntPtr h) { var s = new StringBuilder(200); GetClassName(h, s, 200); return s.ToString(); }
  static uint Idle() { var l = new LAST(); l.size = 8; GetLastInputInfo(ref l); return ((uint)Environment.TickCount - l.time) / 1000; }
  static string Front() { uint p; GetWindowThreadProcessId(GetForegroundWindow(), out p); try { return Process.GetProcessById((int)p).ProcessName; } catch { return "?"; } }
  static List<IntPtr> Own() { var r = new List<IntPtr>(); EnumWindows((h, l) => { uint p; GetWindowThreadProcessId(h, out p); if (p == laqta) r.Add(h); return true; }, IntPtr.Zero); return r; }
  public static Color Cell(int x, int y) { return Color.FromArgb(40 + x * 37 % 200, 40 + y * 53 % 200, (x + y) * 29 % 256); }

  [DllImport("user32.dll")] static extern void keybd_event(byte k, byte s, uint f, UIntPtr e);
  [DllImport("user32.dll")] static extern void mouse_event(uint f, int x, int y, uint d, UIntPtr e);
  // --- Two screens: where each one is, how big, and how much Windows enlarges it.
  [StructLayout(LayoutKind.Sequential)] struct HEADER { public int type, size; public uint low; public int high; public uint id; }
  [StructLayout(LayoutKind.Sequential)] struct SCALES { public HEADER h; public int min, now, max; }
  [StructLayout(LayoutKind.Sequential)] struct SCALE { public HEADER h; public int steps; }
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)] struct SOURCE { public HEADER h; [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string name; }
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)] struct DEVMODE { [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string name; public short v1, v2, size, extra; public int fields, x, y, o, f; public short c, d, r, t, l; [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string form; public short px; public int bits, width, height, flags, hz, a1, a2, a3, a4, a5, a6, a7, a8; }
  [DllImport("user32.dll")] static extern int GetDisplayConfigBufferSizes(uint f, out uint paths, out uint modes);
  [DllImport("user32.dll")] static extern int QueryDisplayConfig(uint f, ref uint paths, byte[] p, ref uint modes, byte[] m, IntPtr t);
  [DllImport("user32.dll")] static extern int DisplayConfigGetDeviceInfo(ref SCALES s);
  [DllImport("user32.dll")] static extern int DisplayConfigGetDeviceInfo(ref SOURCE s);
  [DllImport("user32.dll")] static extern int DisplayConfigSetDeviceInfo(ref SCALE s);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int ChangeDisplaySettingsEx(string n, ref DEVMODE m, IntPtr h, uint f, IntPtr l);
  [DllImport("user32.dll", CharSet = CharSet.Unicode, EntryPoint = "ChangeDisplaySettingsExW")] static extern int ApplyDisplaySettings(string n, IntPtr m, IntPtr h, uint f, IntPtr l);
  [DllImport("user32.dll")] static extern IntPtr MonitorFromPoint(POINT p, uint f);
  [DllImport("shcore.dll")] static extern int GetDpiForMonitor(IntPtr m, int t, out uint x, out uint y);
  static readonly int[] Percent = { 100, 125, 150, 175, 200, 225, 250, 300, 350, 400, 450, 500 };
  static uint ScaleAt(int x, int y) { uint dx, dy; POINT p; p.X = x; p.Y = y; GetDpiForMonitor(MonitorFromPoint(p, 2), 0, out dx, out dy); return dx * 100 / 96; }
  static string SetScale(string device, int percent) {
    uint paths, modes; GetDisplayConfigBufferSizes(2, out paths, out modes); var p = new byte[paths * 72]; var m = new byte[modes * 64];
    if (QueryDisplayConfig(2, ref paths, p, ref modes, m, IntPtr.Zero) != 0) return "the screens cannot be read";
    for (int i = 0; i < paths; i++) {
      var h = new HEADER { low = BitConverter.ToUInt32(p, i * 72), high = BitConverter.ToInt32(p, i * 72 + 4), id = BitConverter.ToUInt32(p, i * 72 + 8) };
      var name = new SOURCE { h = h }; name.h.type = 1; name.h.size = Marshal.SizeOf(typeof(SOURCE)); DisplayConfigGetDeviceInfo(ref name); if (name.name != device) continue;
      var have = new SCALES { h = h }; have.h.type = -3; have.h.size = Marshal.SizeOf(typeof(SCALES)); if (DisplayConfigGetDeviceInfo(ref have) != 0) return "its scaling cannot be read";
      var want = new SCALE { h = h, steps = Array.IndexOf(Percent, percent) + have.min }; want.h.type = -4; want.h.size = Marshal.SizeOf(typeof(SCALE));
      return "set to " + percent + "%: answer " + DisplayConfigSetDeviceInfo(ref want) + " (steps " + want.steps + ", allowed " + have.min + " to " + have.max + ")";
    }
    return "no such screen";
  }
  /// Real keys and a real mouse would land in whatever the user is doing, so only GitHub's own computers may use them.
  static void OnlyOnGitHub() { if (Environment.GetEnvironmentVariable("GITHUB_ACTIONS") != "true") throw new InvalidOperationException("real keys and mouse are only for GitHub's computers"); }
  static void Mouse(uint f) { mouse_event(f, 0, 0, 0, UIntPtr.Zero); Thread.Sleep(30); }
  static string Name(IntPtr h) { if (h == IntPtr.Zero) return "nothing"; if (pattern != null && h == (IntPtr)pattern.Invoke((Func<IntPtr>)(() => pattern.Handle))) return "pattern"; uint q; GetWindowThreadProcessId(h, out q); if (q == laqta) return Text(h) == "Laqta" ? "Laqta's window" : "the bar"; string who; try { who = Process.GetProcessById((int)q).ProcessName; } catch { who = "?"; } return "another window (" + who + ": " + Text(h) + ", " + Class(h) + ")"; }

  static string Do(string[] a) {
    switch (a[0]) {
      case "press": { OnlyOnGitHub(); var keys = a[1].Split(',').Select(k => Convert.ToByte(k, 16)).ToArray(); foreach (var k in keys) { keybd_event(k, 0, (uint)(k == 0x2C || k >= 0x21 && k <= 0x2E || k == 0x5B ? 1 : 0), UIntPtr.Zero); Thread.Sleep(20); } if (a.Length > 2) Thread.Sleep(int.Parse(a[2])); foreach (var k in keys.Reverse()) { keybd_event(k, 0, (uint)(2 | (k == 0x2C || k >= 0x21 && k <= 0x2E || k == 0x5B ? 1 : 0)), UIntPtr.Zero); Thread.Sleep(20); } return "ok"; }
      case "click": OnlyOnGitHub(); SetCursorPos(int.Parse(a[1]), int.Parse(a[2])); Thread.Sleep(60); Mouse(a.Length > 3 ? 8u : 2u); Mouse(a.Length > 3 ? 16u : 4u); return "ok";
      case "drag": { OnlyOnGitHub(); int x1 = int.Parse(a[1]), y1 = int.Parse(a[2]), x2 = int.Parse(a[3]), y2 = int.Parse(a[4]); SetCursorPos(x1, y1); Thread.Sleep(60); Mouse(2); for (int i = 1; i <= 10; i++) { SetCursorPos(x1 + (x2 - x1) * i / 10, y1 + (y2 - y1) * i / 10); Thread.Sleep(15); } Thread.Sleep(60); Mouse(4); return "ok"; }
      case "hold": { OnlyOnGitHub(); int x1 = int.Parse(a[1]), y1 = int.Parse(a[2]), x2 = int.Parse(a[3]), y2 = int.Parse(a[4]); SetCursorPos(x1, y1); Thread.Sleep(60); Mouse(2); for (int i = 1; i <= 10; i++) { SetCursorPos(x1 + (x2 - x1) * i / 10, y1 + (y2 - y1) * i / 10); Thread.Sleep(15); } return "ok"; }
      case "release": OnlyOnGitHub(); Mouse(4); return "ok";
      case "shot": { OnlyOnGitHub(); var b = Screen.PrimaryScreen.Bounds; using (var m = new Bitmap(b.Width, b.Height)) { using (var g = Graphics.FromImage(m)) g.CopyFromScreen(b.X, b.Y, 0, 0, b.Size); m.Save(a[1], System.Drawing.Imaging.ImageFormat.Png); } return "saved"; }
      case "layout": return string.Join("; ", Screen.AllScreens.Select(z => z.DeviceName.Replace("\\\\.\\", "") + (z.Primary ? " (main)" : "") + " " + z.Bounds.Width + "x" + z.Bounds.Height + " at " + z.Bounds.X + "," + z.Bounds.Y + " " + ScaleAt(z.Bounds.X + 5, z.Bounds.Y + 5) + "%"));
      case "scale": OnlyOnGitHub(); return SetScale(Screen.AllScreens.First(z => !z.Primary).DeviceName, int.Parse(a[1]));
      case "place": { OnlyOnGitHub(); var d = new DEVMODE(); d.size = (short)Marshal.SizeOf(typeof(DEVMODE)); d.fields = 0x20 | 0x80000 | 0x100000; d.x = int.Parse(a[1]); d.y = int.Parse(a[2]); d.width = int.Parse(a[3]); d.height = int.Parse(a[4]); int one = ChangeDisplaySettingsEx(Screen.AllScreens.First(z => !z.Primary).DeviceName, ref d, IntPtr.Zero, 0x10000001, IntPtr.Zero), two = ApplyDisplaySettings(null, IntPtr.Zero, IntPtr.Zero, 0, IntPtr.Zero); return "answers " + one + ", " + two; }
      case "pattern-at": { var r = (RECT)pattern.Invoke((Func<RECT>)(() => { RECT q; GetWindowRect(pattern.Handle, out q); return q; })); return r.L + "," + r.T + "," + (r.R - r.L) + "," + (r.B - r.T); }
      case "front": return Name(GetForegroundWindow());
      case "show": return ShowWindow((IntPtr)long.Parse(a[1]), int.Parse(a[2])) ? "was shown" : "was hidden";
      case "order": { var p = pattern == null ? IntPtr.Zero : (IntPtr)pattern.Invoke((Func<IntPtr>)(() => pattern.Handle)); var r = new List<string>(); EnumWindows((h, l) => { uint q; GetWindowThreadProcessId(h, out q); if (!IsWindowVisible(h)) return true; if (h == p) r.Add("pattern"); else if (q == laqta && Text(h).StartsWith("Laqta")) r.Add(Text(h) == "Laqta" ? "Laqta's window" : "the bar"); return true; }, IntPtr.Zero); return string.Join(" > ", r); }
      case "idle": return Idle() + "|" + Front();
      case "launch": {
        foreach (var old in Process.GetProcessesByName("laqta")) return "a Laqta is running already";
        front = GetForegroundWindow(); GetCursorPos(out mouse);
        Environment.SetEnvironmentVariable("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS", "--remote-debugging-port=9333");
        Environment.SetEnvironmentVariable("WEBVIEW2_USER_DATA_FOLDER", a[3]);
        var s = new STARTUP(); s.cb = Marshal.SizeOf(typeof(STARTUP)); s.desktop = desktop; PROC p;
        if (!CreateProcess(null, new StringBuilder("cmd.exe /d /s /c \"\"" + a[1] + "\" 2> \"" + a[2] + "\"\""), IntPtr.Zero, IntPtr.Zero, false, 0x08000000, IntPtr.Zero, null, ref s, out p)) return "not started: " + Marshal.GetLastWin32Error();
        for (int i = 0; i < 100; i++) { Thread.Sleep(50); var found = Process.GetProcessesByName("laqta"); if (found.Length == 1) { laqta = found[0].Id; return "" + laqta; } }
        return "not found";
      }
      case "windows": return string.Join(";", Own().Select(h => { RECT r; uint f; GetWindowRect(h, out r); GetWindowDisplayAffinity(h, out f); return h + "," + Text(h).Replace(",", " ") + "," + Class(h) + "," + (IsWindowVisible(h) ? "shown" : "hidden") + "," + r.L + "," + r.T + "," + (r.R - r.L) + "," + (r.B - r.T) + "," + f + "," + (GetForegroundWindow() == h ? "front" : "-"); }));
      case "hotkey": foreach (var h in Own()) if (Class(h) == "global_hotkey_app") return PostMessage(h, 0x312, (IntPtr)uint.Parse(a[1]), (IntPtr)uint.Parse(a[2])) ? "sent" : "refused " + Marshal.GetLastWin32Error(); return "no hot key window";
      case "screens": return string.Join(";", Screen.AllScreens.Select(s => s.Bounds.X + "," + s.Bounds.Y + "," + s.Bounds.Width + "," + s.Bounds.Height));
      case "cursor": SetCursorPos(int.Parse(a[1]), int.Parse(a[2])); return "ok";
      case "pattern": {
        var ready = new ManualResetEvent(false); var b = new Rectangle(int.Parse(a[1]), int.Parse(a[2]), int.Parse(a[3]), int.Parse(a[4]));
        string where = "?"; var t = new Thread(() => { if (!Hide()) { where = "refused, it would show on " + Where(); ready.Set(); return; } where = "ok, on " + Where(); SetThreadDpiAwarenessContext((IntPtr)(-4)); var f = new Form { FormBorderStyle = FormBorderStyle.None, StartPosition = FormStartPosition.Manual, ShowInTaskbar = false, AutoScaleMode = AutoScaleMode.None, Text = "Laqta test pattern" };
          f.Paint += (o, e) => { for (int y = 0; y * 100 < f.ClientSize.Height; y++) for (int x = 0; x * 100 < f.ClientSize.Width; x++) using (var brush = new SolidBrush(Cell(x, y))) e.Graphics.FillRectangle(brush, x * 100, y * 100, 100, 100); };
          f.Shown += (o, e) => { f.Bounds = b; f.Activate(); SetForegroundWindow(f.Handle); ready.Set(); }; f.Bounds = b; pattern = f; Application.Run(f); });
        t.SetApartmentState(ApartmentState.STA); t.IsBackground = true; t.Start(); ready.WaitOne(3000); Thread.Sleep(300); return where;
      }
      case "pattern-front": pattern.Invoke((Action)(() => { pattern.BringToFront(); pattern.Activate(); SetForegroundWindow(pattern.Handle); })); return GetForegroundWindow() == (IntPtr)pattern.Invoke((Func<IntPtr>)(() => pattern.Handle)) ? "front" : "not in front";
      case "pattern-off": if (pattern != null) pattern.Invoke((Action)(() => pattern.Close())); pattern = null; return "ok";
      case "pixel": { var dc = GetDC(IntPtr.Zero); var c = GetPixel(dc, int.Parse(a[1]), int.Parse(a[2])); ReleaseDC(IntPtr.Zero, dc); return (c & 255) + "," + (c >> 8 & 255) + "," + (c >> 16 & 255); }
      case "taskbar": { var bar = AutomationElement.FromHandle(Inside()); var names = new List<string>(); foreach (AutomationElement e in bar.FindAll(TreeScope.Descendants, System.Windows.Automation.Condition.TrueCondition)) { try { if (e.Current.Name.Contains("Laqta")) names.Add(e.Current.Name.Replace("|", " ")); } catch { } } return names.Count == 0 ? "none" : string.Join(" / ", names.Distinct()); }
      case "close": PostMessage((IntPtr)long.Parse(a[1]), 0x10, IntPtr.Zero, IntPtr.Zero); return "asked";
      case "ended": try { var q = Process.GetProcessById(laqta); return q.WaitForExit(int.Parse(a[1])) ? "ended" : "still running"; } catch (ArgumentException) { return "ended"; }
      case "stop": try { if (laqta != 0) Process.GetProcessById(laqta).Kill(); } catch { } if (pattern != null) pattern.Invoke((Action)(() => pattern.Close())); pattern = null; if (desktop == null && front != IntPtr.Zero) { SetCursorPos(mouse.X, mouse.Y); if (IsWindow(front)) SetForegroundWindow(front); } return "ok";
    }
    return "unknown command";
  }
  public static void Run(string hidden) {
    desktop = string.IsNullOrEmpty(hidden) ? null : hidden;
    var t = new Thread(() => {
      SetThreadDpiAwarenessContext((IntPtr)(-4));
      if (desktop != null) { var d = CreateDesktop(desktop, IntPtr.Zero, IntPtr.Zero, 0, 0x10000000, IntPtr.Zero); hiddenDesktop = d; if (d == IntPtr.Zero || !Hide()) { Console.WriteLine("no hidden desktop: " + Marshal.GetLastWin32Error()); return; } }
      Console.WriteLine("ready"); string line;
      while ((line = Console.In.ReadLine()) != null) { string answer; try { answer = Do(line.Split('|')); } catch (Exception e) { answer = "failed: " + e.GetType().Name + " " + e.Message.Replace("\r", " ").Replace("\n", " "); } Console.WriteLine(answer); }
    });
    t.SetApartmentState(ApartmentState.MTA); t.Start(); t.Join();
  }
}

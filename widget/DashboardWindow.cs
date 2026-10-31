using System;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;

namespace VabesCompanion {
  // Match only a dashboard title in a supported browser, never the public site.
  public static class DashboardWindow {
    delegate bool EnumProc(IntPtr window,IntPtr parameter);
    [DllImport("user32.dll")]static extern bool EnumWindows(EnumProc callback,IntPtr parameter);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)]static extern int GetWindowText(IntPtr window,StringBuilder text,int count);
    [DllImport("user32.dll")]static extern uint GetWindowThreadProcessId(IntPtr window,out uint process);
    [DllImport("user32.dll")]static extern bool IsWindowVisible(IntPtr window);
    [DllImport("user32.dll")]static extern bool IsIconic(IntPtr window);
    [DllImport("user32.dll")]static extern bool ShowWindowAsync(IntPtr window,int command);
    [DllImport("user32.dll")]static extern bool SetForegroundWindow(IntPtr window);
    static DateTime lastLaunch=DateTime.MinValue;
    public static bool Matches(string title){return Regex.IsMatch(title??"",@"^(?:⚠\s*\d+\s*·\s*)?(?:Vabes|Табло(?: циклов)?)\s*·\s*\d+\s*(?:в работе|working)(?:\s*[-—]\s*(?:Google Chrome|Microsoft Edge))?$",RegexOptions.IgnoreCase);}
    static IntPtr Find(){
      IntPtr match=IntPtr.Zero;int best=-1;
      EnumWindows(delegate(IntPtr window,IntPtr unused){
        if(!IsWindowVisible(window)&&!IsIconic(window))return true;
        var text=new StringBuilder(512);GetWindowText(window,text,text.Capacity);if(!Matches(text.ToString()))return true;
        try{uint id;GetWindowThreadProcessId(window,out id);using(var process=Process.GetProcessById((int)id)){
          string name=process.ProcessName.ToLowerInvariant();if(name!="msedge"&&name!="chrome")return true;
          int score=(name=="msedge"?2:0)+(text.ToString().EndsWith("Google Chrome")||text.ToString().EndsWith("Microsoft Edge")?0:4);
          if(score>best){best=score;match=window;}
        }}catch{}return true;
      },IntPtr.Zero);return match;
    }
    static void Launch(){
      if(DateTime.UtcNow-lastLaunch<TimeSpan.FromSeconds(3))return;lastLaunch=DateTime.UtcNow;
      try{Process.Start(new ProcessStartInfo("msedge.exe","--app=http://127.0.0.1:7090/ --start-maximized"){UseShellExecute=true});}
      catch{Process.Start(new ProcessStartInfo("http://127.0.0.1:7090/"){UseShellExecute=true});}
    }
    public static void Open(){var window=Find();if(window==IntPtr.Zero){Launch();return;}ShowWindowAsync(window,9);SetForegroundWindow(window);}
    public static void Toggle(){var window=Find();if(window==IntPtr.Zero){Launch();return;}if(IsIconic(window)){ShowWindowAsync(window,9);SetForegroundWindow(window);}else ShowWindowAsync(window,6);}
    public static void SelfTest(){
      foreach(string title in new[]{"Vabes · 2 в работе","⚠ 5 · Vabes · 3 working","⚠ 2 · Табло · 1 в работе","Vabes · 2 working - Google Chrome"})if(!Matches(title))throw new Exception("Dashboard title rejected");
      foreach(string title in new[]{"Vabes — Less babysitting. More building.","Vabes — Owl companion","ChatGPT","Vabes · unrelated"})if(Matches(title))throw new Exception("Unrelated window accepted");
    }
  }
}

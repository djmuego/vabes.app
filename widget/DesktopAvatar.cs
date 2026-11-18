using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Web.Script.Serialization;
using System.Windows;
using System.Windows.Media;
using System.Windows.Media.Imaging;

namespace VabesCompanion {
  public sealed class DesktopHero {
    public string id { get; set; }
    public string name { get; set; }
    public int order { get; set; }
  }

  // Sprites are built from the same approved SVGs and scenes as the lab.
  internal sealed class DesktopAvatar : FrameworkElement {
    const int FrameSize = 160;
    const int FirstGesture = 2;
    const int FrameCount = 17;
    readonly Stopwatch clock = Stopwatch.StartNew();
    readonly Dictionary<string, BitmapSource[]> art = new Dictionary<string, BitmapSource[]>();
    readonly DesktopHero[] heroes;
    BitmapSource[] frames;
    string mood = "offline";
    bool motion = true, subscribed;
    double gestureAt = -100, hopAt = -100, nextIdle = 24, lastFrame;
    public string HeroId { get; private set; }
    public string HeroName { get; private set; }
    public IEnumerable<DesktopHero> Heroes { get { return heroes; } }
    public int RenderedFrames { get; private set; }
    public string Behavior { get; set; }
    public bool Motion {
      get { return motion; }
      set { motion = value; if (!value) Acknowledge(); Subscribe(); InvalidateVisual(); }
    }
    bool CanMove { get { return motion && SystemParameters.ClientAreaAnimation; } }

    static Stream Resource(string name) {
      return typeof(DesktopAvatar).Assembly.GetManifestResourceStream("hero." + name);
    }
    public DesktopAvatar(string selected) {
      using (var input = new StreamReader(Resource("roster.json")))
        heroes = new JavaScriptSerializer().Deserialize<DesktopHero[]>(input.ReadToEnd());
      Array.Sort(heroes, (a, b) => a.order.CompareTo(b.order));
      if (!Select(selected)) Select("01-vabes");
      Loaded += delegate { Subscribe(); };
      Unloaded += delegate { Unsubscribe(); };
      IsVisibleChanged += delegate { Subscribe(); };
    }
    public bool Select(string id) {
      var hero = Array.Find(heroes, entry => entry.id == id);
      if (hero == null) return false;
      if (!art.TryGetValue(id, out frames)) {
        using (var stream = Resource(id + ".png")) {
          var atlas = BitmapFrame.Create(stream, BitmapCreateOptions.PreservePixelFormat, BitmapCacheOption.OnLoad);
          if (atlas.PixelWidth != FrameSize * FrameCount || atlas.PixelHeight != FrameSize)
            throw new InvalidDataException("Invalid desktop hero atlas: " + id);
          frames = new BitmapSource[FrameCount];
          for (int i = 0; i < frames.Length; i++) {
            frames[i] = new CroppedBitmap(atlas, new Int32Rect(i * FrameSize, 0, FrameSize, FrameSize));
            frames[i].Freeze();
          }
        }
        art.Add(id, frames);
      }
      HeroId = id;
      HeroName = hero.name;
      Acknowledge();
      return true;
    }
    void Subscribe() {
      if (!IsLoaded || !IsVisible || !CanMove) { Unsubscribe(); return; }
      if (subscribed) return;
      subscribed = true;
      CompositionTarget.Rendering += RenderFrame;
    }
    void Unsubscribe() {
      if (!subscribed) return;
      subscribed = false;
      CompositionTarget.Rendering -= RenderFrame;
    }
    void RenderFrame(object sender, EventArgs args) {
      if (!CanMove) { InvalidateVisual(); Unsubscribe(); return; }
      double now = clock.Elapsed.TotalSeconds;
      if (now - lastFrame < 1.0 / 24) return;
      lastFrame = now;
      if (mood == "calm" && now >= nextIdle && now - gestureAt >= GestureSeconds) {
        if (Behavior == "active") Hop(); else Wave();
      }
      RenderedFrames++;
      InvalidateVisual();
    }
    double GestureSeconds { get { return Behavior == "active" ? 2.8 : 3.6; } }
    public void SetMood(string next) {
      if (mood == next) return;
      mood = next;
      if (next == "happy") Hop();
      if (next == "resting") Acknowledge();
      InvalidateVisual();
    }
    public void Pulse() { if (mood == "working" || mood == "thinking") Wave(); }
    public void Wave() {
      if (!CanMove || mood == "resting") return;
      gestureAt = clock.Elapsed.TotalSeconds;
      nextIdle = gestureAt + (Behavior == "active" ? 18 : 42);
      InvalidateVisual();
    }
    public void Hop() {
      if (!CanMove) return;
      hopAt = clock.Elapsed.TotalSeconds;
      Wave();
    }
    public void SetWaiting(bool waiting) { if (waiting) Wave(); }
    public void CallAttention() { if (Behavior == "active") Hop(); else Wave(); }
    public void Glitch() { Acknowledge(); }
    public void Acknowledge() {
      gestureAt = hopAt = -100;
      nextIdle = clock.Elapsed.TotalSeconds + (Behavior == "active" ? 18 : 42);
      InvalidateVisual();
    }
    public void RenderPose(string state, double progress) {
      mood = state;
      if (state != "resting") gestureAt = clock.Elapsed.TotalSeconds - progress;
      InvalidateVisual();
    }
    internal static double HopHeight(double progress) {
      return progress > 0 && progress < 1 ? 4 * progress * (1 - progress) : 0;
    }
    protected override void OnRender(DrawingContext dc) {
      base.OnRender(dc);
      double size = Math.Min(ActualWidth, ActualHeight);
      double now = clock.Elapsed.TotalSeconds, elapsed = now - gestureAt;
      int index = mood == "resting" ? 1 : 0;
      if (CanMove && index == 0 && elapsed >= 0 && elapsed < GestureSeconds)
        index = FirstGesture + (int)(elapsed / GestureSeconds * (FrameCount - FirstGesture));
      double lift = CanMove ? size * (Behavior == "active" ? .055 : .033) * HopHeight((now - hopAt) / .46) : 0;
      dc.DrawRectangle(Brushes.Transparent, null, new Rect(RenderSize));
      dc.DrawImage(frames[index], new Rect((ActualWidth - size) / 2, (ActualHeight - size) / 2 - lift, size, size));
    }
  }
}

#engine v8
#feature-id    Utilities > NewtonianDiffractionSpikes
#feature-info  Simulates realistic Newtonian telescope diffraction spikes on stars with per-star optics, star groups, interactive preview, stretched/unstretched image support, continuous zoom, presets, and instance support (V8 JavaScript Runtime).

"use strict";

if ( typeof CoreApplication !== "undefined" && typeof CoreApplication.ensureMinimumVersion === "function" )
   CoreApplication.ensureMinimumVersion( 1, 9, 4 );

// V8 built-in enum resolvers (prefer V8 dot-namespaced enums with safe fallbacks)
const DT_STRING  = ( typeof DataType !== "undefined" && DataType.String  !== undefined ) ? DataType.String  : ( typeof DataType_String  !== "undefined" ? DataType_String  : 14 );
const DT_INT32   = ( typeof DataType !== "undefined" && DataType.Int32   !== undefined ) ? DataType.Int32   : ( typeof DataType_Int32   !== "undefined" ? DataType_Int32   : 3 );
const DT_UINT32  = ( typeof DataType !== "undefined" && DataType.UInt32  !== undefined ) ? DataType.UInt32  : ( typeof DataType_UInt32  !== "undefined" ? DataType_UInt32  : 4 );
const DT_DOUBLE  = ( typeof DataType !== "undefined" && DataType.Double  !== undefined ) ? DataType.Double  : ( typeof DataType_Double  !== "undefined" ? DataType_Double  : 8 );
const DT_BOOLEAN = ( typeof DataType !== "undefined" && DataType.Boolean !== undefined ) ? DataType.Boolean : ( typeof DataType_Boolean !== "undefined" ? DataType_Boolean : 9 );

const TA_LEFT        = ( typeof TextAlign !== "undefined" && TextAlign.Left       !== undefined ) ? TextAlign.Left       : ( typeof TextAlign_Left       !== "undefined" ? TextAlign_Left       : 0x0001 );
const TA_RIGHT       = ( typeof TextAlign !== "undefined" && TextAlign.Right      !== undefined ) ? TextAlign.Right      : ( typeof TextAlign_Right      !== "undefined" ? TextAlign_Right      : 0x0002 );
const TA_VERT_CENTER = ( typeof TextAlign !== "undefined" && TextAlign.VertCenter !== undefined ) ? TextAlign.VertCenter : ( typeof TextAlign_VertCenter !== "undefined" ? TextAlign_VertCenter : 0x0080 );

const FS_FLAT  = ( typeof FrameStyle  !== "undefined" && FrameStyle.Flat  !== undefined ) ? FrameStyle.Flat  : ( typeof FrameStyle_Flat  !== "undefined" ? FrameStyle_Flat  : 0 );
const SB_OK    = ( typeof StdButton   !== "undefined" && StdButton.Ok     !== undefined ) ? StdButton.Ok     : ( typeof StdButton_Ok     !== "undefined" ? StdButton_Ok     : 1 );
const SI_ERROR = ( typeof StdIcon     !== "undefined" && StdIcon.Error    !== undefined ) ? StdIcon.Error    : ( typeof StdIcon_Error    !== "undefined" ? StdIcon_Error    : 3 );
const KM_SHIFT = ( typeof KeyModifier !== "undefined" && KeyModifier.Shift !== undefined ) ? KeyModifier.Shift : ( typeof KeyModifier_Shift !== "undefined" ? KeyModifier_Shift : 0x02 );
const MB_LEFT  = ( typeof MouseButton !== "undefined" && MouseButton.Left  !== undefined ) ? MouseButton.Left  : ( typeof MouseButton_Left  !== "undefined" ? MouseButton_Left  : 1 );
const MB_RIGHT = ( typeof MouseButton !== "undefined" && MouseButton.Right !== undefined ) ? MouseButton.Right : ( typeof MouseButton_Right !== "undefined" ? MouseButton_Right : 2 );

function makeRgba( r, g, b, a )
{
   return ( ( ( a & 0xFF ) << 24 ) | ( ( r & 0xFF ) << 16 ) | ( ( g & 0xFF ) << 8 ) | ( b & 0xFF ) ) >>> 0;
}
function colorRed( c )   { return ( c >>> 16 ) & 0xFF; }
function colorGreen( c ) { return ( c >>> 8 ) & 0xFF; }
function colorBlue( c )  { return c & 0xFF; }
function createGraphics( target )
{
   if ( typeof Graphics !== "undefined" )
      return new Graphics( target );
   return new VectorGraphics( target );
}
function logWrite( s )
{
   if ( typeof console !== "undefined" && typeof console.write === "function" )
      console.write( s );
   else if ( typeof Console !== "undefined" && typeof Console.write === "function" )
      Console.write( s );
}
function logWriteln( s )
{
   if ( typeof console !== "undefined" && typeof console.writeln === "function" )
      console.writeln( s );
   else if ( typeof Console !== "undefined" && typeof Console.writeln === "function" )
      Console.writeln( s );
}
function logNoteln( s )
{
   if ( typeof console !== "undefined" && typeof console.noteln === "function" )
      console.noteln( s );
   else if ( typeof Console !== "undefined" && typeof Console.noteln === "function" )
      Console.noteln( s );
   else
      logWriteln( s );
}
function pumpEvents()
{
   if ( typeof CoreApplication !== "undefined" && typeof CoreApplication.processEvents === "function" )
      CoreApplication.processEvents();
   else if ( typeof processEvents === "function" )
      processEvents();
}
function drawBitmapScaledSafe( g, x0, y0, x1, y1, bmp )
{
   var ix0 = Math.round( x0 ), iy0 = Math.round( y0 );
   var ix1 = Math.round( x1 ), iy1 = Math.round( y1 );
   var w = Math.max( 1, ix1 - ix0 );
   var h = Math.max( 1, iy1 - iy0 );
   if ( typeof g.drawScaledBitmap === "function" )
   {
      try
      {
         g.drawScaledBitmap( ix0, iy0, ix1, iy1, bmp );
         return;
      }
      catch ( e1 )
      {
         try
         {
            g.drawScaledBitmap( new Rect( ix0, iy0, ix1, iy1 ), bmp );
            return;
         }
         catch ( e2 ) {}
      }
   }
   if ( typeof bmp.scaled === "function" )
      g.drawBitmap( ix0, iy0, bmp.scaled( w, h ) );
   else
      g.drawBitmap( ix0, iy0, bmp );
}

const SCRIPT_TITULO  = "NewtonianDiffractionSpikes";
const SCRIPT_VERSION = "V 1.1";
const SCRIPT_AUTOR   = "This script was developed by <b>Jaume Guillam\u00F3n.</b>";
const SCRIPT_CONTRIB = "Contributor <b>Txema Arnillas</b>";
const SCRIPT_INFO_1  = "Physically inspired Newtonian telescope diffraction spike simulation for the brightest stars in stretched or unstretched (linear) images.";
const SCRIPT_INFO_11 = "<b>Workflow:</b> Detect stars, Delete All, or add individual stars. Select All, a Group, or a Single Star in the left panel to tune its own optics.";
const SCRIPT_INFO_2  = "<b>Mouse:</b> Left-Click star: Toggle | Double-Click star: Edit optics | Right-Click (or Shift+Click): Add individual star | Wheel: Zoom | Drag: Pan.";
const SCRIPT_INFO_3  = "Supports <b>Stretched (Non-Linear)</b> &amp; <b>Unstretched (Linear)</b> data, per-star optics, tracked star groups, V8 runtime, and automatic configuration memory.";

const PREF = "NewtonianDiffractionSpikesV11/";

function rStr( k, d )
{
   const v = Settings.read( PREF + k, DT_STRING );
   return Settings.lastReadOK ? v : d;
}
function rInt( k, d )
{
   const v = Settings.read( PREF + k, DT_INT32 );
   return Settings.lastReadOK ? v : d;
}
function rDbl( k, d )
{
   const v = Settings.read( PREF + k, DT_DOUBLE );
   return Settings.lastReadOK ? v : d;
}
function rBol( k, d )
{
   const v = Settings.read( PREF + k, DT_BOOLEAN );
   return Settings.lastReadOK ? v : d;
}
function rU32( k, d )
{
   const v = Settings.read( PREF + k, DT_UINT32 );
   return Settings.lastReadOK ? v : d;
}

function getDialogFilePath( dlg )
{
   if ( dlg.filePath !== undefined && dlg.filePath != null && dlg.filePath.length > 0 )
      return dlg.filePath;
   return dlg.fileName;
}

const UI_FONT_PT   = 8;
const BTN_PAD_CSS  = "QPushButton { font-size: 8pt; padding: 3px 8px; }";
const BTN_ZOOM_CSS = "QPushButton { font-size: 8pt; padding: 3px 6px; }";

function resolverFamiliaUI( ctrl )
{
   try
   {
      if ( ctrl != null && ctrl.font != null && ctrl.font.family && ctrl.font.family.length > 0 )
         return ctrl.font.family;
   }
   catch ( e ) {}
   return "Helvetica";
}

function crearFuente( fam, tam, neg, cur )
{
   var f = new Font( fam, tam );
   f.bold = !!neg;
   f.italic = !!cur;
   return f;
}

function aplicarFuenteUI( ctrl, pt, bold, italic )
{
   if ( ctrl == null )
      return;
   try
   {
      var fam = resolverFamiliaUI( ctrl );
      var tam = ( pt !== undefined && pt > 0 ) ? pt : UI_FONT_PT;
      ctrl.font = crearFuente( fam, tam, !!bold, !!italic );
   }
   catch ( e ) {}
}

function lbl( p, t, alignRight )
{
   var l = new Label( p );
   l.text = t;
   l.textAlignment = ( alignRight ? TA_RIGHT : TA_LEFT ) | TA_VERT_CENTER;
   aplicarFuenteUI( l, UI_FONT_PT, false, false );
   return l;
}

function aplicarFuentePequenaBoton( b, bold )
{
   aplicarFuenteUI( b, UI_FONT_PT, !!bold, false );
}

function makePaddedBtn( parent, text, iconRes, minW )
{
   var b = new PushButton( parent );
   b.text = text;
   if ( iconRes !== undefined && iconRes != null )
      b.icon = parent.scaledResource( iconRes );
   aplicarFuenteUI( b, UI_FONT_PT, false, false );
   b.styleSheet = BTN_PAD_CSS;
   b.adjustToContents();
   var txtW = b.font.width( text ) + ( ( iconRes !== undefined && iconRes != null ) ? 22 : 0 ) + 20;
   var targetW = Math.max( b.width + 6, txtW );
   if ( minW !== undefined && minW > targetW )
      targetW = minW;
   b.setMinWidth( targetW );
   return b;
}

function calcColorComboWidth( cb, minW )
{
   var txt = "";
   try
   {
      if ( cb != null && cb.currentItem >= 0 && typeof cb.itemText === "function" )
         txt = cb.itemText( cb.currentItem );
   }
   catch ( e ) {}
   if ( !txt || txt.length == 0 )
      txt = "MediumAquamarine";
   var w = cb.font.width( txt ) + 54;
   return Math.max( minW || 92, w );
}

function clamp01( v )
{
   return v < 0.0 ? 0.0 : ( v > 1.0 ? 1.0 : v );
}

function mtfEval( m, x )
{
   if ( x <= 0.0 ) return 0.0;
   if ( x >= 1.0 ) return 1.0;
   if ( Math.abs( x - m ) < 1.0e-7 ) return 0.5;
   return ( ( m - 1.0 ) * x ) / ( ( ( 2.0 * m - 1.0 ) * x ) - m );
}

function computeAutoStfParams( img )
{
   var ch = img.isColor ? 3 : 1;
   var params = new Array();
   var targetBg = 0.25;
   var shadowsClip = -2.8;
   var fullRect = new Rect( 0, 0, img.width, img.height );
   for ( var c = 0; c < ch; ++c )
   {
      var med = img.median( fullRect, c, c );
      var mad = img.MAD( med, fullRect, c, c );
      var sigma = mad * 1.4826;
      if ( sigma < 1.0e-6 )
         sigma = 1.0e-4;
      var c0 = clamp01( med + shadowsClip * sigma );
      var c1 = 1.0;
      var denom = Math.max( 1.0e-6, c1 - c0 );
      var normMed = clamp01( ( med - c0 ) / denom );
      var m = mtfEval( targetBg, normMed );
      if ( m < 1.0e-5 ) m = 1.0e-5;
      if ( m > 0.99999 ) m = 0.99999;
      params.push( { c0: c0, c1: c1, invDenom: 1.0 / denom, m: m, med: med, sigma: sigma } );
   }
   return params;
}

function buildPreviewBitmap( img, maxDim, applyAutoStf )
{
   var iw = img.width;
   var ih = img.height;
   if ( iw <= 0 || ih <= 0 )
      return { bmp: new Bitmap( 1, 1 ), scale: 1.0, stf: null };
   var scale = 1.0;
   if ( Math.max( iw, ih ) > maxDim )
      scale = maxDim / Math.max( iw, ih );
   var pw = Math.max( 1, Math.round( iw * scale ) );
   var ph = Math.max( 1, Math.round( ih * scale ) );
   var bmp = new Bitmap( pw, ph );
   bmp.fill( 0xFF000000 );
   var isColor = img.isColor;
   var stf = applyAutoStf ? computeAutoStfParams( img ) : null;
   var invScale = 1.0 / scale;
   for ( var py = 0; py < ph; ++py )
   {
      var iy = Math.min( ih - 1, Math.floor( ( py + 0.5 ) * invScale ) );
      for ( var px = 0; px < pw; ++px )
      {
         var ix = Math.min( iw - 1, Math.floor( ( px + 0.5 ) * invScale ) );
         var r, g, b;
         if ( isColor )
         {
            r = clamp01( img.sample( ix, iy, 0 ) );
            g = clamp01( img.sample( ix, iy, 1 ) );
            b = clamp01( img.sample( ix, iy, 2 ) );
            if ( stf != null )
            {
               r = mtfEval( stf[0].m, clamp01( ( r - stf[0].c0 ) * stf[0].invDenom ) );
               g = mtfEval( stf[1].m, clamp01( ( g - stf[1].c0 ) * stf[1].invDenom ) );
               b = mtfEval( stf[2].m, clamp01( ( b - stf[2].c0 ) * stf[2].invDenom ) );
            }
         }
         else
         {
            var v = clamp01( img.sample( ix, iy, 0 ) );
            if ( stf != null )
               v = mtfEval( stf[0].m, clamp01( ( v - stf[0].c0 ) * stf[0].invDenom ) );
            r = g = b = v;
         }
         bmp.setPixel( px, py, makeRgba( Math.round( r * 255 ), Math.round( g * 255 ), Math.round( b * 255 ), 255 ) );
      }
   }
   return { bmp: bmp, scale: scale, stf: stf };
}

function sampleLuminance( img, x, y )
{
   if ( img.isColor )
      return 0.2126 * img.sample( x, y, 0 ) + 0.7152 * img.sample( x, y, 1 ) + 0.0722 * img.sample( x, y, 2 );
   return img.sample( x, y, 0 );
}

function measureStarAt( img, cx, cy, bgMed, bgSigma )
{
   var w = img.width;
   var h = img.height;
   var winR = 14;
   var x0 = Math.max( 1, Math.round( cx ) - winR );
   var x1 = Math.min( w - 2, Math.round( cx ) + winR );
   var y0 = Math.max( 1, Math.round( cy ) - winR );
   var y1 = Math.min( h - 2, Math.round( cy ) + winR );

   var peak = 0.0;
   var pxBest = Math.round( cx );
   var pyBest = Math.round( cy );
   for ( var y = y0; y <= y1; ++y )
   {
      for ( var x = x0; x <= x1; ++x )
      {
         var v = sampleLuminance( img, x, y );
         if ( v > peak )
         {
            peak = v;
            pxBest = x;
            pyBest = y;
         }
      }
   }

   var netPeak = Math.max( 1.0e-5, peak - bgMed );
   var halfThresh = bgMed + netPeak * 0.35;
   var sumW = 0.0, sumX = 0.0, sumY = 0.0;
   var area = 0;
   var flux = 0.0;
   var rRef = 16;
   var rx0 = Math.max( 0, pxBest - rRef );
   var rx1 = Math.min( w - 1, pxBest + rRef );
   var ry0 = Math.max( 0, pyBest - rRef );
   var ry1 = Math.min( h - 1, pyBest + rRef );

   for ( var yy = ry0; yy <= ry1; ++yy )
   {
      for ( var xx = rx0; xx <= rx1; ++xx )
      {
         var lv = sampleLuminance( img, xx, yy );
         var above = lv - bgMed;
         if ( above > bgSigma * 2.5 )
         {
            flux += above;
            if ( lv >= halfThresh )
            {
               area += 1;
               sumW += above;
               sumX += xx * above;
               sumY += yy * above;
            }
         }
      }
   }

   var finalX = ( sumW > 0 ) ? ( sumX / sumW ) : pxBest;
   var finalY = ( sumW > 0 ) ? ( sumY / sumW ) : pyBest;
   var radius = Math.max( 2.0, Math.min( 40.0, Math.sqrt( Math.max( 1, area ) / Math.PI ) * 1.45 ) );

   // Sample chromatic tint in an annulus outside saturated core
   var cr = 1.0, cg = 1.0, cb = 1.0;
   if ( img.isColor )
   {
      var rIn = Math.max( 1.5, radius * 0.55 );
      var rOut = Math.max( rIn + 2.5, radius * 1.6 );
      var irMax = Math.min( 28, Math.ceil( rOut ) );
      var sr = 0.0, sg = 0.0, sb = 0.0, cnt = 0.0;
      for ( var dy = -irMax; dy <= irMax; ++dy )
      {
         var sy = Math.round( finalY ) + dy;
         if ( sy < 0 || sy >= h ) continue;
         for ( var dx = -irMax; dx <= irMax; ++dx )
         {
            var sx = Math.round( finalX ) + dx;
            if ( sx < 0 || sx >= w ) continue;
            var d = Math.sqrt( dx * dx + dy * dy );
            if ( d >= rIn && d <= rOut )
            {
               var vr = Math.max( 0.0, img.sample( sx, sy, 0 ) - bgMed );
               var vg = Math.max( 0.0, img.sample( sx, sy, 1 ) - bgMed );
               var vb = Math.max( 0.0, img.sample( sx, sy, 2 ) - bgMed );
               if ( vr < 0.96 && vg < 0.96 && vb < 0.96 )
               {
                  sr += vr; sg += vg; sb += vb; cnt += 1.0;
               }
            }
         }
      }
      if ( cnt > 0 && ( sr + sg + sb ) > 1.0e-5 )
      {
         var mx = Math.max( sr, Math.max( sg, sb ) );
         // Blend gently toward white for natural photographic starlight
         cr = 0.35 + 0.65 * ( sr / mx );
         cg = 0.35 + 0.65 * ( sg / mx );
         cb = 0.35 + 0.65 * ( sb / mx );
      }
   }

   return {
      x: finalX,
      y: finalY,
      radius: radius,
      peak: netPeak,
      flux: Math.max( netPeak, flux ),
      r: cr,
      g: cg,
      b: cb,
      selected: true,
      manual: false
   };
}

function detectBrightestStars( img, maxStars, sensitivitySigma, minSepPx, progressCb, randomPick, baseOptics )
{
   var w = img.width;
   var h = img.height;
   if ( progressCb ) progressCb( 10, "Estimating image background & noise..." );

   var bgMed = img.median();
   var bgMad = img.MAD( bgMed );
   var bgSigma = bgMad * 1.4826;
   if ( bgSigma < 1.0e-6 )
      bgSigma = 1.0e-4;

   var effSigma = randomPick ? Math.max( 2.2, sensitivitySigma * 0.72 ) : sensitivitySigma;
   var thresh = bgMed + bgSigma * effSigma;
   var stride = Math.max( 1, Math.floor( Math.max( w, h ) / 1200 ) );
   var margin = Math.max( 6, stride * 2 );
   var candidates = new Array();

   if ( progressCb ) progressCb( 30, randomPick ? "Scanning stellar pool for random rescan..." : "Scanning image for bright stellar peaks..." );

   var ySpan = Math.max( 1, h - margin * 2 );
   for ( var y = margin; y < h - margin; y += stride )
   {
      if ( progressCb && ( ( y - margin ) % Math.max( stride * 40, Math.floor( ySpan / 8 ) ) < stride ) )
      {
         var pct = 30 + Math.round( 40 * ( ( y - margin ) / ySpan ) );
         progressCb( pct, "Scanning stellar peaks..." );
      }
      for ( var x = margin; x < w - margin; x += stride )
      {
         var v = sampleLuminance( img, x, y );
         if ( v < thresh )
            continue;
         // 3x3 local peak test at current stride
         if ( v >= sampleLuminance( img, x - stride, y ) &&
              v >= sampleLuminance( img, x + stride, y ) &&
              v >= sampleLuminance( img, x, y - stride ) &&
              v >= sampleLuminance( img, x, y + stride ) &&
              v >= sampleLuminance( img, x - stride, y - stride ) &&
              v >= sampleLuminance( img, x + stride, y - stride ) &&
              v >= sampleLuminance( img, x - stride, y + stride ) &&
              v >= sampleLuminance( img, x + stride, y + stride ) )
         {
            // Quick aperture sum to prioritize truly large/bright stars over hot pixels
            var nSum = sampleLuminance( img, x - 1, y ) + sampleLuminance( img, x + 1, y ) +
                       sampleLuminance( img, x, y - 1 ) + sampleLuminance( img, x, y + 1 );
            if ( nSum * 0.25 > bgMed + bgSigma * Math.max( 1.8, effSigma * 0.45 ) )
            {
               candidates.push( { x: x, y: y, score: v + nSum * 0.35 } );
            }
         }
      }
   }

   candidates.sort( function( a, b ) { return b.score - a.score; } );
   if ( progressCb ) progressCb( 75, "Refining centroids, sizes & star colors..." );

   var kept = new Array();
   var sep2 = minSepPx * minSepPx;
   var maxEval = Math.min( candidates.length, randomPick ? Math.max( maxStars * 10, 240 ) : Math.max( maxStars * 6, 150 ) );

   for ( var i = 0; i < maxEval; ++i )
   {
      var cand = candidates[i];
      var tooClose = false;
      for ( var k = 0; k < kept.length; ++k )
      {
         var dx = cand.x - kept[k].x;
         var dy = cand.y - kept[k].y;
         if ( dx * dx + dy * dy < sep2 )
         {
            tooClose = true;
            break;
         }
      }
      if ( tooClose )
         continue;

      var star = measureStarAt( img, cand.x, cand.y, bgMed, bgSigma );
      // Re-check centroid distance after refinement
      for ( var m = 0; m < kept.length; ++m )
      {
         var dx2 = star.x - kept[m].x;
         var dy2 = star.y - kept[m].y;
         if ( dx2 * dx2 + dy2 * dy2 < sep2 )
         {
            tooClose = true;
            break;
         }
      }
      if ( !tooClose )
         kept.push( star );
   }

   kept.sort( function( a, b ) { return ( b.flux * b.radius ) - ( a.flux * a.radius ); } );

   if ( randomPick && kept.length > 0 )
   {
      // Cap pool to bright/prominent stars, then Fisher-Yates shuffle for a fresh random subset
      var poolLimit = Math.min( kept.length, Math.max( maxStars * 4, 80 ) );
      var pool = kept.slice( 0, poolLimit );
      for ( var sh = pool.length - 1; sh > 0; --sh )
      {
         var rIdx = Math.floor( Math.random() * ( sh + 1 ) );
         var tmp = pool[sh];
         pool[sh] = pool[rIdx];
         pool[rIdx] = tmp;
      }
      if ( pool.length > maxStars )
      {
         kept = pool.slice( 0, maxStars );
      }
      else
      {
         kept = pool;
         // If image has <= maxStars total stars, randomly toggle ~60-85% so every click changes selection
         var keepCount = Math.max( 1, Math.round( kept.length * ( 0.55 + Math.random() * 0.30 ) ) );
         for ( var rs = 0; rs < kept.length; ++rs )
            kept[rs].selected = ( rs < keepCount );
      }
      kept.sort( function( a, b ) { return ( b.flux * b.radius ) - ( a.flux * a.radius ); } );
   }
   else if ( kept.length > maxStars )
   {
      kept.length = maxStars;
   }

   // Normalize relative strength (0.35..1.0) across detected stars so length scales naturally
   var maxMetric = 1.0e-5;
   for ( var j = 0; j < kept.length; ++j )
   {
      var met = Math.sqrt( kept[j].flux ) * Math.pow( kept[j].radius, 0.55 );
      kept[j].metric = met;
      if ( met > maxMetric )
         maxMetric = met;
   }
   for ( var j = 0; j < kept.length; ++j )
   {
      kept[j].id = j + 1;
      kept[j].relStrength = 0.35 + 0.65 * ( kept[j].metric / maxMetric );
      kept[j].label = "Star #" + ( j + 1 ) + " (" + Math.round( kept[j].x ) + ", " + Math.round( kept[j].y ) + ") R=" + kept[j].radius.toFixed( 1 ) + "px";
      kept[j].groupId = "Group 1";
      kept[j].optics = cloneOpticsObj( baseOptics, null );
   }

   if ( progressCb ) progressCb( 100, ( randomPick ? "Random rescan: " : "Detected " ) + kept.length + " stars." );
   return { stars: kept, bgMed: bgMed, bgSigma: bgSigma };
}

function getSpikeCountFromIndex( idx )
{
   if ( idx == 0 ) return 2;
   if ( idx == 1 ) return 4;
   if ( idx == 2 ) return 6;
   return 8;
}

function getSpikeIndexFromCount( cnt )
{
   if ( cnt == 2 ) return 0;
   if ( cnt == 4 ) return 1;
   if ( cnt == 6 ) return 2;
   return 3;
}

function cloneOpticsObj( op, fallback )
{
   var src = op || fallback || {};
   var fb = fallback || {};
   var scIdx = ( src.spikeCountIdx !== undefined ) ? src.spikeCountIdx
             : ( src.spikeCount !== undefined ? getSpikeIndexFromCount( src.spikeCount )
             : ( fb.spikeCountIdx !== undefined ? fb.spikeCountIdx : 1 ) );
   return {
      spikeCountIdx: scIdx,
      spikeCount: getSpikeCountFromIndex( scIdx ),
      spikeLength: ( src.spikeLength !== undefined ) ? Math.round( src.spikeLength ) : ( fb.spikeLength !== undefined ? Math.round( fb.spikeLength ) : 100 ),
      spikeAngle: ( src.spikeAngle !== undefined ) ? Math.round( src.spikeAngle ) : ( fb.spikeAngle !== undefined ? Math.round( fb.spikeAngle ) : 45 ),
      spikeContrast: ( src.spikeContrast !== undefined ) ? Math.round( src.spikeContrast ) : ( fb.spikeContrast !== undefined ? Math.round( fb.spikeContrast ) : 100 ),
      spikeThickness: ( src.spikeThickness !== undefined ) ? src.spikeThickness : ( fb.spikeThickness !== undefined ? fb.spikeThickness : 1.8 ),
      spikeFalloff: ( src.spikeFalloff !== undefined ) ? Math.round( src.spikeFalloff ) : ( fb.spikeFalloff !== undefined ? Math.round( fb.spikeFalloff ) : 55 ),
      haloIntensity: ( src.haloIntensity !== undefined ) ? Math.round( src.haloIntensity ) : ( fb.haloIntensity !== undefined ? Math.round( fb.haloIntensity ) : 35 ),
      dispersion: ( src.dispersion !== undefined ) ? Math.round( src.dispersion ) : ( fb.dispersion !== undefined ? Math.round( fb.dispersion ) : 30 ),
      matchStarColor: ( src.matchStarColor !== undefined ) ? !!src.matchStarColor : ( fb.matchStarColor !== undefined ? !!fb.matchStarColor : true ),
      customColor: ( src.customColor !== undefined ) ? src.customColor : ( fb.customColor !== undefined ? fb.customColor : 0xFFDCE8FF )
   };
}

function formatOpticsTag( op )
{
   var o = cloneOpticsObj( op, null );
   return o.spikeCount + "sp | " + o.spikeLength + "% | " + o.spikeAngle + "\u00B0";
}

function getOrderedGroupNames( stars )
{
   var names = new Array();
   var seen = {};
   for ( var i = 0; i < stars.length; ++i )
   {
      var g = ( stars[i].groupId && stars[i].groupId.length > 0 ) ? stars[i].groupId : "Group 1";
      stars[i].groupId = g;
      if ( !seen[g] )
      {
         seen[g] = true;
         names.push( g );
      }
   }
   return names;
}

function nextUniqueGroupName( stars, prefix )
{
   var used = {};
   for ( var i = 0; i < stars.length; ++i )
      if ( stars[i].groupId )
         used[stars[i].groupId] = true;
   var n = 1;
   while ( used[prefix + n] )
      ++n;
   return prefix + n;
}

function isStarTargeted( st, targetKey )
{
   if ( !targetKey || targetKey == "ALL" )
      return true;
   if ( targetKey.indexOf( "GROUP:" ) == 0 )
      return st.groupId == targetKey.substring( 6 );
   if ( targetKey.indexOf( "STAR:" ) == 0 )
      return st.id == parseInt( targetKey.substring( 5 ), 10 );
   return false;
}

function renderSpikesOnPreviewBitmap( baseBmp, previewScale, stars, cfg )
{
   var pw = baseBmp.width;
   var ph = baseBmp.height;
   var out = new Bitmap( pw, ph );
   // Copy clean preview background first (prefer native Bitmap.assign, fallback to Graphics + end())
   if ( typeof out.assign === "function" )
   {
      out.assign( baseBmp );
   }
   else
   {
      var gCopy = createGraphics( out );
      try
      {
         gCopy.drawBitmap( 0, 0, baseBmp );
      }
      finally
      {
         gCopy.end();
      }
   }

   var maxDimPrev = Math.max( pw, ph );

   for ( var si = 0; si < stars.length; ++si )
   {
      var st = stars[si];
      if ( !st.selected )
         continue;

      // Per-star independent optics (fallback to global cfg if absent)
      var op = st.optics ? st.optics : cfg;
      var numSpikes = ( op.spikeCount !== undefined ) ? op.spikeCount : getSpikeCountFromIndex( op.spikeCountIdx !== undefined ? op.spikeCountIdx : cfg.spikeCountIdx );
      var baseLenPx = maxDimPrev * 0.095 * ( ( op.spikeLength !== undefined ? op.spikeLength : cfg.spikeLength ) / 100.0 );
      var falloffExp = 1.1 + ( ( op.spikeFalloff !== undefined ? op.spikeFalloff : cfg.spikeFalloff ) / 100.0 ) * 3.0;
      var contrastScale = ( op.spikeContrast !== undefined ? op.spikeContrast : cfg.spikeContrast ) / 100.0;
      var haloW = ( ( op.haloIntensity !== undefined ? op.haloIntensity : cfg.haloIntensity ) / 100.0 ) * 0.36;
      var dispAmount = ( op.dispersion !== undefined ? op.dispersion : cfg.dispersion ) / 100.0;
      var opColor = ( op.customColor !== undefined ) ? op.customColor : cfg.customColor;
      var customR = colorRed( opColor ) / 255.0;
      var customG = colorGreen( opColor ) / 255.0;
      var customB = colorBlue( opColor ) / 255.0;
      var matchCol = ( op.matchStarColor !== undefined ) ? !!op.matchStarColor : !!cfg.matchStarColor;
      var opAngle = ( op.spikeAngle !== undefined ) ? op.spikeAngle : cfg.spikeAngle;
      var opThick = ( op.spikeThickness !== undefined ) ? op.spikeThickness : cfg.spikeThickness;
      var thickScaled = Math.max( 0.65, opThick * Math.max( 0.5, previewScale ) );

      var sx = st.x * previewScale;
      var sy = st.y * previewScale;
      var rayLen = baseLenPx * ( st.relStrength !== undefined ? st.relStrength : 0.75 );
      if ( rayLen < 3.0 )
         continue;

      var sr = matchCol ? st.r : customR;
      var sg = matchCol ? st.g : customG;
      var sb = matchCol ? st.b : customB;
      var halfBand = Math.ceil( thickScaled * 4.5 ) + 2;

      for ( var k = 0; k < numSpikes; ++k )
      {
         var ang = ( opAngle + k * ( 360.0 / numSpikes ) ) * Math.PI / 180.0;
         var dx = Math.cos( ang );
         var dy = Math.sin( ang );
         var ex = sx + dx * rayLen;
         var ey = sy + dy * rayLen;

         var minX = Math.max( 0, Math.floor( Math.min( sx, ex ) - halfBand ) );
         var maxX = Math.min( pw - 1, Math.ceil( Math.max( sx, ex ) + halfBand ) );
         var minY = Math.max( 0, Math.floor( Math.min( sy, ey ) - halfBand ) );
         var maxY = Math.min( ph - 1, Math.ceil( Math.max( sy, ey ) + halfBand ) );

         for ( var py = minY; py <= maxY; ++py )
         {
            var ry = py - sy;
            for ( var px = minX; px <= maxX; ++px )
            {
               var rx = px - sx;
               var proj = rx * dx + ry * dy;
               if ( proj < 0.0 || proj > rayLen )
                  continue;
               var perp = Math.abs( -rx * dy + ry * dx );
               if ( perp > halfBand )
                  continue;

               var t = proj / rayLen;
               var axial = Math.pow( 1.0 - t, falloffExp );
               var sigmaCore = Math.max( 0.45, thickScaled * 0.42 * ( 1.0 - 0.35 * t ) );
               var core = Math.exp( -( perp * perp ) / ( 2.0 * sigmaCore * sigmaCore ) );
               var sigmaHalo = sigmaCore * 3.4;
               var halo = haloW * Math.exp( -( perp * perp ) / ( 2.0 * sigmaHalo * sigmaHalo ) );
               var baseInt = contrastScale * axial * ( core + halo );
               if ( baseInt < 0.004 )
                  continue;

               var modR = 1.0, modG = 1.0, modB = 1.0;
               if ( dispAmount > 0.01 )
               {
                  var phase = t * 18.0;
                  modR = 1.0 + dispAmount * 0.28 * Math.cos( phase * 0.90 );
                  modG = 1.0 + dispAmount * 0.22 * Math.cos( phase * 1.05 + 1.2 );
                  modB = 1.0 + dispAmount * 0.28 * Math.cos( phase * 1.22 + 2.5 );
               }

               var addR = clamp01( baseInt * sr * modR );
               var addG = clamp01( baseInt * sg * modG );
               var addB = clamp01( baseInt * sb * modB );

               var origPx = out.pixel( px, py );
               var oR = colorRed( origPx ) / 255.0;
               var oG = colorGreen( origPx ) / 255.0;
               var oB = colorBlue( origPx ) / 255.0;

               // Screen blend for photographic highlight preservation
               var nR = 1.0 - ( 1.0 - oR ) * ( 1.0 - addR );
               var nG = 1.0 - ( 1.0 - oG ) * ( 1.0 - addG );
               var nB = 1.0 - ( 1.0 - oB ) * ( 1.0 - addB );

               out.setPixel( px, py, makeRgba(
                  Math.round( clamp01( nR ) * 255 ),
                  Math.round( clamp01( nG ) * 255 ),
                  Math.round( clamp01( nB ) * 255 ),
                  255
               ) );
            }
         }
      }
   }
   return out;
}

function applySpikesToImage( img, stars, cfg, progressCb )
{
   var iw = img.width;
   var ih = img.height;
   var isColor = img.isColor;
   var maxDimImg = Math.max( iw, ih );
   var isLinear = ( cfg.imageState == 1 );

   // Count selected stars for progress reporting
   var activeStars = new Array();
   for ( var i = 0; i < stars.length; ++i )
   {
      if ( stars[i].selected )
         activeStars.push( stars[i] );
   }
   if ( activeStars.length == 0 )
      return 0;

   // Compute STF inverse scale reference if linear so spikes scale naturally with star peak flux
   var linearGainRef = 1.0;
   if ( isLinear )
   {
      var med = img.median();
      var mad = img.MAD( med );
      var sigma = Math.max( 1.0e-5, mad * 1.4826 );
      linearGainRef = Math.min( 1.0, Math.max( 0.015, sigma * 18.0 ) );
   }

   for ( var si = 0; si < activeStars.length; ++si )
   {
      if ( progressCb )
         progressCb( Math.round( ( si / activeStars.length ) * 95 ), "Rendering diffraction spikes (" + ( si + 1 ) + "/" + activeStars.length + ")..." );

      var st = activeStars[si];
      var op = st.optics ? st.optics : cfg;
      var numSpikes = ( op.spikeCount !== undefined ) ? op.spikeCount : getSpikeCountFromIndex( op.spikeCountIdx !== undefined ? op.spikeCountIdx : cfg.spikeCountIdx );
      var baseLenPx = maxDimImg * 0.095 * ( ( op.spikeLength !== undefined ? op.spikeLength : cfg.spikeLength ) / 100.0 );
      var falloffExp = 1.1 + ( ( op.spikeFalloff !== undefined ? op.spikeFalloff : cfg.spikeFalloff ) / 100.0 ) * 3.0;
      var contrastScale = ( op.spikeContrast !== undefined ? op.spikeContrast : cfg.spikeContrast ) / 100.0;
      var haloW = ( ( op.haloIntensity !== undefined ? op.haloIntensity : cfg.haloIntensity ) / 100.0 ) * 0.36;
      var dispAmount = ( op.dispersion !== undefined ? op.dispersion : cfg.dispersion ) / 100.0;
      var opColor = ( op.customColor !== undefined ) ? op.customColor : cfg.customColor;
      var customR = colorRed( opColor ) / 255.0;
      var customG = colorGreen( opColor ) / 255.0;
      var customB = colorBlue( opColor ) / 255.0;
      var matchCol = ( op.matchStarColor !== undefined ) ? !!op.matchStarColor : !!cfg.matchStarColor;
      var opAngle = ( op.spikeAngle !== undefined ) ? op.spikeAngle : cfg.spikeAngle;
      var thickPx = Math.max( 0.5, ( op.spikeThickness !== undefined ) ? op.spikeThickness : cfg.spikeThickness );

      var sx = st.x;
      var sy = st.y;
      var rayLen = baseLenPx * ( st.relStrength !== undefined ? st.relStrength : 0.75 );
      if ( rayLen < 3.0 )
         continue;

      var sr = matchCol ? st.r : customR;
      var sg = matchCol ? st.g : customG;
      var sb = matchCol ? st.b : customB;
      var halfBand = Math.ceil( thickPx * 4.5 ) + 2;
      var starLinearAmp = isLinear ? Math.max( linearGainRef, st.peak * 0.55 ) : 1.0;

      for ( var k = 0; k < numSpikes; ++k )
      {
         var ang = ( opAngle + k * ( 360.0 / numSpikes ) ) * Math.PI / 180.0;
         var dx = Math.cos( ang );
         var dy = Math.sin( ang );
         var ex = sx + dx * rayLen;
         var ey = sy + dy * rayLen;

         var minX = Math.max( 0, Math.floor( Math.min( sx, ex ) - halfBand ) );
         var maxX = Math.min( iw - 1, Math.ceil( Math.max( sx, ex ) + halfBand ) );
         var minY = Math.max( 0, Math.floor( Math.min( sy, ey ) - halfBand ) );
         var maxY = Math.min( ih - 1, Math.ceil( Math.max( sy, ey ) + halfBand ) );

         for ( var py = minY; py <= maxY; ++py )
         {
            var ry = py - sy;
            for ( var px = minX; px <= maxX; ++px )
            {
               var rx = px - sx;
               var proj = rx * dx + ry * dy;
               if ( proj < 0.0 || proj > rayLen )
                  continue;
               var perp = Math.abs( -rx * dy + ry * dx );
               if ( perp > halfBand )
                  continue;

               var t = proj / rayLen;
               var axial = Math.pow( 1.0 - t, falloffExp );
               var sigmaCore = Math.max( 0.45, thickPx * 0.42 * ( 1.0 - 0.35 * t ) );
               var core = Math.exp( -( perp * perp ) / ( 2.0 * sigmaCore * sigmaCore ) );
               var sigmaHalo = sigmaCore * 3.4;
               var halo = haloW * Math.exp( -( perp * perp ) / ( 2.0 * sigmaHalo * sigmaHalo ) );
               var baseInt = contrastScale * axial * ( core + halo );
               if ( baseInt < 0.001 )
                  continue;

               var modR = 1.0, modG = 1.0, modB = 1.0;
               if ( dispAmount > 0.01 )
               {
                  var phase = t * 18.0;
                  modR = 1.0 + dispAmount * 0.28 * Math.cos( phase * 0.90 );
                  modG = 1.0 + dispAmount * 0.22 * Math.cos( phase * 1.05 + 1.2 );
                  modB = 1.0 + dispAmount * 0.28 * Math.cos( phase * 1.22 + 2.5 );
               }

               if ( isColor )
               {
                  var o0 = clamp01( img.sample( px, py, 0 ) );
                  var o1 = clamp01( img.sample( px, py, 1 ) );
                  var o2 = clamp01( img.sample( px, py, 2 ) );
                  if ( isLinear )
                  {
                     // Physically additive linear flux with smooth highlight protection
                     var e0 = baseInt * baseInt * starLinearAmp * sr * modR;
                     var e1 = baseInt * baseInt * starLinearAmp * sg * modG;
                     var e2 = baseInt * baseInt * starLinearAmp * sb * modB;
                     img.setSample( clamp01( o0 + e0 * ( 1.0 - o0 * 0.65 ) ), px, py, 0 );
                     img.setSample( clamp01( o1 + e1 * ( 1.0 - o1 * 0.65 ) ), px, py, 1 );
                     img.setSample( clamp01( o2 + e2 * ( 1.0 - o2 * 0.65 ) ), px, py, 2 );
                  }
                  else
                  {
                     var a0 = clamp01( baseInt * sr * modR );
                     var a1 = clamp01( baseInt * sg * modG );
                     var a2 = clamp01( baseInt * sb * modB );
                     img.setSample( 1.0 - ( 1.0 - o0 ) * ( 1.0 - a0 ), px, py, 0 );
                     img.setSample( 1.0 - ( 1.0 - o1 ) * ( 1.0 - a1 ), px, py, 1 );
                     img.setSample( 1.0 - ( 1.0 - o2 ) * ( 1.0 - a2 ), px, py, 2 );
                  }
               }
               else
               {
                  var oG = clamp01( img.sample( px, py, 0 ) );
                  var lumTint = sr * 0.299 + sg * 0.587 + sb * 0.114;
                  if ( isLinear )
                  {
                     var eG = baseInt * baseInt * starLinearAmp * lumTint;
                     img.setSample( clamp01( oG + eG * ( 1.0 - oG * 0.65 ) ), px, py, 0 );
                  }
                  else
                  {
                     var aG = clamp01( baseInt * lumTint );
                     img.setSample( 1.0 - ( 1.0 - oG ) * ( 1.0 - aG ), px, py, 0 );
                  }
               }
            }
         }
      }
   }
   if ( progressCb ) progressCb( 100, "Done." );
   return activeStars.length;
}

class NdsDialog extends Dialog
{
   constructor( initialTargetView, headless )
   {
      super();
      aplicarFuenteUI( this, UI_FONT_PT, false, false );
      const self = this;
      this.isHeadless = !!headless;

      this.targetView = new View();
   if ( initialTargetView && !initialTargetView.isNull )
      this.targetView = initialTargetView;
   else if ( ImageWindow.activeWindow != null )
      this.targetView = ImageWindow.activeWindow.currentView;

   // Persistent parameters (seeded with configured defaults)
   this.spikeCountIdx    = rInt( "spikeCountIdx", 1 );
   this.spikeLength      = rInt( "spikeLength", 100 );
   this.spikeAngle       = rInt( "spikeAngle", 45 );
   this.spikeContrast    = rInt( "spikeContrast", 100 );
   this.spikeThickness   = rDbl( "spikeThickness", 1.8 );
   this.spikeFalloff     = rInt( "spikeFalloff", 55 );
   this.haloIntensity    = rInt( "haloIntensity", 35 );
   this.dispersion       = rInt( "dispersion", 30 );
   this.maxStars         = rInt( "maxStars", 20 );
   this.sensitivitySigma = rDbl( "sensitivitySigma", 6.0 );
   this.minSeparation    = rInt( "minSeparation", 20 );
   this.imageState       = rInt( "imageState", 0 ); // 0 = Stretched (default), 1 = Unstretched (Linear)
   this.autoStfPreview   = rBol( "autoStfPreview", true );
   this.matchStarColor   = rBol( "matchStarColor", true );
   this.customColor      = rU32( "customColor", 0xFFDCE8FF );
   this.outputMode       = rInt( "outputMode", 0 ); // 0 = Apply to View, 1 = Create New Image
   this.showMarkers      = rBol( "showMarkers", true );
   this.showBefore       = false;

   // Preview & detection state
   this.detectedStars       = [];
   this.editTargetKey       = rStr( "editTargetKey", "ALL" );
   this.editTargetKeys      = [];
   this.treeRowMeta         = [];
   this.syncingControls     = false;
   this.userClearedStars    = false;
   this.bgMed               = 0.0;
   this.bgSigma             = 0.001;
   this.cachedCleanPrevBmp  = null;
   this.cachedSpikesPrevBmp = null;
   this.previewScale        = 1.0;
   this.zoomFactor          = 1.0;
   this.fitZoom             = true;
   this.panX                = 0;
   this.panY                = 0;
   this.dragMode            = 0;
   this.dragStartX          = 0;
   this.dragStartY          = 0;
   this.origPanX            = 0;
   this.origPanY            = 0;
   this.movedDuringDrag     = false;
   this.starListCollapsed   = rBol( "starListCollapsed", false );
   this.updatingTreeStars   = false;
   this.lastNodeUpdatedTime = 0;
   this.lastStarClickId     = -1;
   this.lastStarClickTime   = 0;
   this.focusArrowStarId    = -1;
   this.focusArrowUntil     = 0;
   this.focusArrowTimer     = null;
   this.dialogReady         = false;
   this.loadProgressPct     = 0;
   this.loadProgressMsg     = "";

   this.obtenerOpticaActual = function()
   {
      return {
         spikeCountIdx: self.spikeCountIdx,
         spikeCount: getSpikeCountFromIndex( self.spikeCountIdx ),
         spikeLength: Math.round( self.spikeLength ),
         spikeAngle: Math.round( self.spikeAngle ),
         spikeContrast: Math.round( self.spikeContrast ),
         spikeThickness: self.spikeThickness,
         spikeFalloff: Math.round( self.spikeFalloff ),
         haloIntensity: Math.round( self.haloIntensity ),
         dispersion: Math.round( self.dispersion ),
         matchStarColor: !!self.matchStarColor,
         customColor: self.customColor
      };
   };

   this.serializarEstrellas = function()
   {
      var arr = new Array();
      for ( var i = 0; i < self.detectedStars.length; ++i )
      {
         var st = self.detectedStars[i];
         arr.push( {
            id: st.id,
            x: st.x,
            y: st.y,
            radius: st.radius,
            peak: st.peak,
            flux: st.flux,
            r: st.r,
            g: st.g,
            b: st.b,
            relStrength: st.relStrength,
            selected: !!st.selected,
            manual: !!st.manual,
            label: st.label,
            groupId: st.groupId || "Group 1",
            optics: cloneOpticsObj( st.optics, self.obtenerOpticaActual() )
         } );
      }
      return arr;
   };

   this.obtenerMetaVista = function()
   {
      if ( self.targetView == null || self.targetView.isNull )
         return "";
      var img = self.targetView.image;
      return self.targetView.id + "|" + img.width + "|" + img.height;
   };

   this.obtenerObjetoConfig = function()
   {
      return {
         spikeCountIdx: self.spikeCountIdx,
         spikeCount: getSpikeCountFromIndex( self.spikeCountIdx ),
         spikeLength: Math.round( self.spikeLength ),
         spikeAngle: Math.round( self.spikeAngle ),
         spikeContrast: Math.round( self.spikeContrast ),
         spikeThickness: self.spikeThickness,
         spikeFalloff: Math.round( self.spikeFalloff ),
         haloIntensity: Math.round( self.haloIntensity ),
         dispersion: Math.round( self.dispersion ),
         maxStars: Math.round( self.maxStars ),
         sensitivitySigma: self.sensitivitySigma,
         minSeparation: Math.round( self.minSeparation ),
         imageState: self.imageState,
         autoStfPreview: self.autoStfPreview,
         matchStarColor: self.matchStarColor,
         customColor: self.customColor,
         outputMode: self.outputMode,
         showMarkers: self.showMarkers,
         editTargetKey: self.editTargetKey,
         stars: self.serializarEstrellas()
      };
   };

   this.serializarEstrellasCompacto = function()
   {
      var arr = new Array();
      for ( var i = 0; i < self.detectedStars.length; ++i )
      {
         var st = self.detectedStars[i];
         var op = cloneOpticsObj( st.optics, self.obtenerOpticaActual() );
         arr.push( {
            id: st.id,
            x: Math.round( st.x * 10 ) / 10,
            y: Math.round( st.y * 10 ) / 10,
            radius: Math.round( st.radius * 10 ) / 10,
            peak: Math.round( st.peak * 1000 ) / 1000,
            flux: Math.round( st.flux * 10 ) / 10,
            r: Math.round( st.r * 1000 ) / 1000,
            g: Math.round( st.g * 1000 ) / 1000,
            b: Math.round( st.b * 1000 ) / 1000,
            relStrength: Math.round( st.relStrength * 1000 ) / 1000,
            selected: !!st.selected,
            manual: !!st.manual,
            label: st.label,
            groupId: st.groupId || "Group 1",
            optics: op
         } );
      }
      return arr;
   };

   this.guardarAjustes = function( includeStars )
   {
      try
      {
         var c = self.obtenerObjetoConfig();
         Settings.write( PREF + "spikeCountIdx", DT_INT32, c.spikeCountIdx );
         Settings.write( PREF + "spikeLength", DT_INT32, c.spikeLength );
         Settings.write( PREF + "spikeAngle", DT_INT32, c.spikeAngle );
         Settings.write( PREF + "spikeContrast", DT_INT32, c.spikeContrast );
         Settings.write( PREF + "spikeThickness", DT_DOUBLE, c.spikeThickness );
         Settings.write( PREF + "spikeFalloff", DT_INT32, c.spikeFalloff );
         Settings.write( PREF + "haloIntensity", DT_INT32, c.haloIntensity );
         Settings.write( PREF + "dispersion", DT_INT32, c.dispersion );
         Settings.write( PREF + "maxStars", DT_INT32, c.maxStars );
         Settings.write( PREF + "sensitivitySigma", DT_DOUBLE, c.sensitivitySigma );
         Settings.write( PREF + "minSeparation", DT_INT32, c.minSeparation );
         Settings.write( PREF + "imageState", DT_INT32, c.imageState );
         Settings.write( PREF + "autoStfPreview", DT_BOOLEAN, c.autoStfPreview );
         Settings.write( PREF + "matchStarColor", DT_BOOLEAN, c.matchStarColor );
         Settings.write( PREF + "customColor", DT_UINT32, c.customColor );
         Settings.write( PREF + "outputMode", DT_INT32, c.outputMode );
         Settings.write( PREF + "showMarkers", DT_BOOLEAN, c.showMarkers );
         Settings.write( PREF + "starListCollapsed", DT_BOOLEAN, !!self.starListCollapsed );
         Settings.write( PREF + "editTargetKey", DT_STRING, self.editTargetKey || "ALL" );
         if ( includeStars )
         {
            var meta = self.obtenerMetaVista();
            if ( meta.length > 0 )
            {
               var starsJson = JSON.stringify( self.serializarEstrellasCompacto() );
               if ( starsJson.length <= 24000 )
               {
                  Settings.write( PREF + "savedViewMeta", DT_STRING, meta );
                  Settings.write( PREF + "savedStarsJson", DT_STRING, starsJson );
               }
            }
         }
      }
      catch ( e ) {}
   };

   this.setLoadingProgress = function( pct, msg )
   {
      // NEVER call processEvents() during dialog construction while PixInsight's QMenu is unwinding
      if ( self.isHeadless || !self.dialogReady || self.progressBarCtrl == null )
         return;
      if ( pct < 0 )
      {
         self.progressBarCtrl.visible = false;
      }
      else
      {
         self.loadProgressPct = Math.max( 0, Math.min( 100, pct ) );
         self.loadProgressMsg = msg || "Processing...";
         self.progressBarCtrl.visible = true;
         self.progressBarCtrl.repaint();
      }
      pumpEvents();
   };

   this.countSelectedStars = function()
   {
      var n = 0;
      for ( var i = 0; i < self.detectedStars.length; ++i )
      {
         if ( self.detectedStars[i].selected )
            ++n;
      }
      return n;
   };

   this.actualizarInfoBar = function()
   {
      if ( self.lblInfoPrev == null )
         return;
      var zPct = Math.round( self.zoomFactor * 100 );
      var sel = self.countSelectedStars();
      var tot = self.detectedStars.length;
      var grpCount = getOrderedGroupNames( self.detectedStars ).length;
      var stTxt = ( self.imageState == 1 ) ? "Linear" : "Stretched";
      var befTxt = self.showBefore ? " | [BEFORE]" : "";
      var nextTxt = "Zoom: " + zPct + "% | Stars: " + sel + "/" + tot + " (" + grpCount + " grp) | " + stTxt + befTxt;
      if ( self.lblInfoPrev.text != nextTxt )
         self.lblInfoPrev.text = nextTxt;
   };

   this.actualizarEstiloBotones = function()
   {
      if ( self.btnMarkers != null )
      {
         self.btnMarkers.text = self.showMarkers ? "Markers [ON]" : "Markers";
         aplicarFuentePequenaBoton( self.btnMarkers, self.showMarkers );
         self.btnMarkers.styleSheet = self.showMarkers
            ? "QPushButton { font-size: 8pt; padding: 3px 8px; background-color: #7A5B14; color: #FFFFFF; font-weight: bold; }"
            : "QPushButton { font-size: 8pt; padding: 3px 8px; }";
      }
      if ( self.btnAutoStf != null )
      {
         var stfActive = ( self.imageState == 1 && self.autoStfPreview );
         self.btnAutoStf.enabled = ( self.imageState == 1 );
         self.btnAutoStf.text = stfActive ? "Auto-STF [ON]" : "Auto-STF";
         aplicarFuentePequenaBoton( self.btnAutoStf, stfActive );
         self.btnAutoStf.styleSheet = stfActive
            ? "QPushButton { font-size: 8pt; padding: 3px 8px; background-color: #1F5E78; color: #FFFFFF; font-weight: bold; }"
            : "QPushButton { font-size: 8pt; padding: 3px 8px; }";
      }
      if ( self.btnBefore != null )
      {
         self.btnBefore.text = self.showBefore ? "Before [ON]" : "Before / After";
         aplicarFuentePequenaBoton( self.btnBefore, self.showBefore );
         self.btnBefore.styleSheet = self.showBefore
            ? "QPushButton { font-size: 8pt; padding: 3px 8px; background-color: #570069; color: #FFFFFF; font-weight: bold; }"
            : "QPushButton { font-size: 8pt; padding: 3px 8px; }";
      }
   };

   this.cargarOpticaEnPanel = function( op )
   {
      if ( op == null )
         return;
      var o = cloneOpticsObj( op, self.obtenerOpticaActual() );
      self.syncingControls = true;
      self.spikeCountIdx  = o.spikeCountIdx;
      self.spikeLength    = o.spikeLength;
      self.spikeAngle     = o.spikeAngle;
      self.spikeContrast  = o.spikeContrast;
      self.spikeThickness = o.spikeThickness;
      self.spikeFalloff   = o.spikeFalloff;
      self.haloIntensity  = o.haloIntensity;
      self.dispersion     = o.dispersion;
      self.matchStarColor = o.matchStarColor;
      self.customColor    = o.customColor;

      if ( self.cbSpikes != null )      self.cbSpikes.currentItem = self.spikeCountIdx;
      if ( self.ncLen != null )         self.ncLen.setValue( self.spikeLength );
      if ( self.ncAng != null )         self.ncAng.setValue( self.spikeAngle );
      if ( self.ncCon != null )         self.ncCon.setValue( self.spikeContrast );
      if ( self.ncThk != null )         self.ncThk.setValue( self.spikeThickness );
      if ( self.ncFal != null )         self.ncFal.setValue( self.spikeFalloff );
      if ( self.ncHalo != null )        self.ncHalo.setValue( self.haloIntensity );
      if ( self.ncDisp != null )        self.ncDisp.setValue( self.dispersion );
      if ( self.chkMatchColor != null ) self.chkMatchColor.checked = self.matchStarColor;
      if ( self.cbTintColor != null )
      {
         self.cbTintColor.currentColor = self.customColor;
         self.cbTintColor.enabled = !self.matchStarColor;
      }
      self.syncingControls = false;
   };

   this.cargarOpticaDeTargetEnPanel = function()
   {
      for ( var i = 0; i < self.detectedStars.length; ++i )
      {
         if ( isStarTargeted( self.detectedStars[i], self.editTargetKey ) )
         {
            if ( self.detectedStars[i].optics )
               self.cargarOpticaEnPanel( self.detectedStars[i].optics );
            return;
         }
      }
   };

   this.aplicarOpticaATarget = function( persistStars )
   {
      var op = self.obtenerOpticaActual();
      for ( var i = 0; i < self.detectedStars.length; ++i )
      {
         if ( isStarTargeted( self.detectedStars[i], self.editTargetKey ) )
            self.detectedStars[i].optics = cloneOpticsObj( op, null );
      }
      self.refrescarTextosArbolEstrellas();
      self.guardarAjustes( !!persistStars );
      self.actualizarPreviewSpikes();
   };

   this.seleccionarEnComboTarget = function( key )
   {
      if ( self.cbEditTarget == null || self.editTargetKeys.length == 0 )
         return;
      var foundIdx = 0;
      for ( var k = 0; k < self.editTargetKeys.length; ++k )
      {
         if ( self.editTargetKeys[k] == key )
         {
            foundIdx = k;
            break;
         }
      }
      self.editTargetKey = self.editTargetKeys[foundIdx];
      self.syncingControls = true;
      self.cbEditTarget.currentItem = foundIdx;
      self.syncingControls = false;
   };

   this.poblarComboTarget = function()
   {
      if ( self.cbEditTarget == null )
         return;
      self.syncingControls = true;
      self.cbEditTarget.clear();
      self.editTargetKeys = new Array();

      self.cbEditTarget.addItem( "All Stars (" + self.detectedStars.length + ")" );
      self.editTargetKeys.push( "ALL" );

      var groups = getOrderedGroupNames( self.detectedStars );
      for ( var g = 0; g < groups.length; ++g )
      {
         var gName = groups[g];
         var cnt = 0;
         for ( var s = 0; s < self.detectedStars.length; ++s )
            if ( self.detectedStars[s].groupId == gName )
               ++cnt;
         self.cbEditTarget.addItem( "Group: " + gName + " (" + cnt + ( cnt == 1 ? " star)" : " stars)" ) );
         self.editTargetKeys.push( "GROUP:" + gName );
      }

      for ( var i = 0; i < self.detectedStars.length; ++i )
      {
         var st = self.detectedStars[i];
         self.cbEditTarget.addItem( "Star: " + st.label + " [" + st.groupId + "]" );
         self.editTargetKeys.push( "STAR:" + st.id );
      }

      var foundIdx = 0;
      for ( var k = 0; k < self.editTargetKeys.length; ++k )
      {
         if ( self.editTargetKeys[k] == self.editTargetKey )
         {
            foundIdx = k;
            break;
         }
      }
      self.editTargetKey = self.editTargetKeys[foundIdx];
      self.cbEditTarget.currentItem = foundIdx;
      self.syncingControls = false;
   };

   this.obtenerMetaNodoArbol = function( node )
   {
      if ( node == null )
         return null;
      if ( node.nodeKind == "GROUP" || node.nodeKind == "STAR" )
         return { kind: node.nodeKind, groupId: node.groupId, starId: node.starId, starIndex: node.starIndex };
      if ( self.treeStars != null && typeof self.treeStars.childIndex === "function" )
      {
         var rIdx = self.treeStars.childIndex( node );
         if ( rIdx >= 0 && rIdx < self.treeRowMeta.length )
            return self.treeRowMeta[rIdx];
      }
      if ( self.treeStars != null && typeof node.text === "function" )
      {
         var targetTxt = node.text( 0 );
         var n = self.treeStars.numberOfChildren;
         for ( var i = 0; i < n && i < self.treeRowMeta.length; ++i )
         {
            var ch = self.treeStars.child( i );
            if ( ch != null && typeof ch.text === "function" && ch.text( 0 ) == targetTxt )
               return self.treeRowMeta[i];
         }
      }
      return null;
   };

   this.refrescarTextosArbolEstrellas = function()
   {
      if ( self.treeStars == null )
         return;
      self.updatingTreeStars = true;
      var n = self.treeStars.numberOfChildren;
      for ( var idx = 0; idx < n; ++idx )
      {
         var node = self.treeStars.child( idx );
         var meta = ( idx < self.treeRowMeta.length ) ? self.treeRowMeta[idx] : self.obtenerMetaNodoArbol( node );
         if ( node == null || meta == null )
            continue;
         if ( meta.kind == "GROUP" )
         {
            var gName = meta.groupId;
            var cnt = 0;
            var selInGrp = 0;
            var firstStar = null;
            for ( var i = 0; i < self.detectedStars.length; ++i )
            {
               if ( self.detectedStars[i].groupId == gName )
               {
                  if ( firstStar == null )
                     firstStar = self.detectedStars[i];
                  ++cnt;
                  if ( self.detectedStars[i].selected )
                     ++selInGrp;
               }
            }
            node.checked = ( selInGrp > 0 );
            var grpTag = ( firstStar != null ) ? formatOpticsTag( firstStar.optics ) : "";
            var grpEditing = ( self.editTargetKey == ( "GROUP:" + gName ) ) ? " [EDITING]" : "";
            node.setText( 0, "[Group] " + gName + " (" + cnt + ( cnt == 1 ? " star" : " stars" ) + ") - " + grpTag + grpEditing );
         }
         else if ( meta.kind == "STAR" )
         {
            var sIdx = meta.starIndex;
            if ( sIdx !== undefined && sIdx >= 0 && sIdx < self.detectedStars.length )
            {
               var st = self.detectedStars[sIdx];
               node.checked = !!st.selected;
               var tag = st.manual ? "[Individual] " : "[Auto] ";
               var stEditing = ( self.editTargetKey == ( "STAR:" + st.id ) ) ? " [EDITING]" : "";
               node.setText( 0, "   " + tag + st.label + " | " + formatOpticsTag( st.optics ) + stEditing );
            }
         }
      }
      self.updatingTreeStars = false;
   };

   this.poblarArbolEstrellas = function()
   {
      if ( self.treeStars == null )
         return;
      self.updatingTreeStars = true;
      self.treeStars.clear();
      self.treeRowMeta = [];

      var groups = getOrderedGroupNames( self.detectedStars );
      for ( var g = 0; g < groups.length; ++g )
      {
         var gName = groups[g];
         var members = [];
         var selInGrp = 0;
         for ( var i = 0; i < self.detectedStars.length; ++i )
         {
            if ( self.detectedStars[i].groupId == gName )
            {
               members.push( { star: self.detectedStars[i], idx: i } );
               if ( self.detectedStars[i].selected )
                  ++selInGrp;
            }
         }
         if ( members.length == 0 )
            continue;

         var grpNode = new TreeBoxNode( self.treeStars );
         grpNode.checkable = true;
         grpNode.checked = ( selInGrp > 0 );
         grpNode.nodeKind = "GROUP";
         grpNode.groupId = gName;
         self.treeRowMeta.push( { kind: "GROUP", groupId: gName, starId: -1, starIndex: -1 } );

         var grpTag = formatOpticsTag( members[0].star.optics );
         var grpEditing = ( self.editTargetKey == ( "GROUP:" + gName ) ) ? " [EDITING]" : "";
         grpNode.setText( 0, "[Group] " + gName + " (" + members.length + ( members.length == 1 ? " star" : " stars" ) + ") - " + grpTag + grpEditing );

         for ( var m = 0; m < members.length; ++m )
         {
            var st = members[m].star;
            var stNode = new TreeBoxNode( self.treeStars );
            stNode.checkable = true;
            stNode.checked = !!st.selected;
            stNode.nodeKind = "STAR";
            stNode.starId = st.id;
            stNode.starIndex = members[m].idx;
            self.treeRowMeta.push( { kind: "STAR", groupId: gName, starId: st.id, starIndex: members[m].idx } );
            var tag = st.manual ? "[Individual] " : "[Auto] ";
            var stEditing = ( self.editTargetKey == ( "STAR:" + st.id ) ) ? " [EDITING]" : "";
            stNode.setText( 0, "   " + tag + st.label + " | " + formatOpticsTag( st.optics ) + stEditing );
         }
      }
      self.updatingTreeStars = false;
   };

   this.reconstruirFondoPreview = function()
   {
      if ( self.isHeadless )
         return;
      if ( self.targetView == null || self.targetView.isNull )
      {
         self.cachedCleanPrevBmp = null;
         self.cachedSpikesPrevBmp = null;
         return;
      }
      var useStf = ( self.imageState == 1 && self.autoStfPreview );
      self.setLoadingProgress( 25, useStf ? "Generating Auto-STF preview bitmap..." : "Generating preview bitmap..." );
      var res = buildPreviewBitmap( self.targetView.image, 1100, useStf );
      self.cachedCleanPrevBmp = res.bmp;
      self.previewScale = res.scale;
      self.setLoadingProgress( -1, "" );
   };

   this.actualizarPreviewSpikes = function()
   {
      if ( self.isHeadless )
         return;
      if ( self.cachedCleanPrevBmp == null && self.targetView != null && !self.targetView.isNull )
         self.reconstruirFondoPreview();
      if ( self.cachedCleanPrevBmp != null )
         self.cachedSpikesPrevBmp = renderSpikesOnPreviewBitmap( self.cachedCleanPrevBmp, self.previewScale, self.detectedStars, self.obtenerObjetoConfig() );
      else
         self.cachedSpikesPrevBmp = null;
      self.actualizarInfoBar();
      if ( self.dialogReady && self.previewCtrl != null )
         self.previewCtrl.repaint();
   };

   this.restaurarEstrellasGuardadas = function()
   {
      var meta = self.obtenerMetaVista();
      if ( meta.length == 0 )
         return false;
      var savedMeta = rStr( "savedViewMeta", "" );
      var savedJson = rStr( "savedStarsJson", "" );
      if ( savedMeta != meta || savedJson.length == 0 )
         return false;
      try
      {
         var arr = JSON.parse( savedJson );
         if ( !Array.isArray( arr ) )
            return false;
         var baseOp = self.obtenerOpticaActual();
         var restored = new Array();
         for ( var i = 0; i < arr.length; ++i )
         {
            var it = arr[i];
            if ( !it ) continue;
            restored.push( {
               id: ( it.id !== undefined ) ? it.id : ( i + 1 ),
               x: it.x || 0,
               y: it.y || 0,
               radius: it.radius || 6.0,
               peak: it.peak || 0.8,
               flux: it.flux || 10.0,
               r: ( it.r !== undefined ) ? it.r : 1.0,
               g: ( it.g !== undefined ) ? it.g : 1.0,
               b: ( it.b !== undefined ) ? it.b : 1.0,
               relStrength: ( it.relStrength !== undefined ) ? it.relStrength : 0.75,
               selected: ( it.selected !== undefined ) ? !!it.selected : true,
               manual: !!it.manual,
               label: it.label || ( "Star #" + ( i + 1 ) ),
               groupId: ( it.groupId && it.groupId.length > 0 ) ? it.groupId : "Group 1",
               optics: cloneOpticsObj( it.optics, baseOp )
            } );
         }
         self.detectedStars = restored;
         self.userClearedStars = ( restored.length == 0 );
         if ( self.targetView != null && !self.targetView.isNull )
         {
            var img = self.targetView.image;
            self.bgMed = img.median();
            self.bgSigma = Math.max( 1.0e-4, img.MAD( self.bgMed ) * 1.4826 );
         }
         self.poblarComboTarget();
         self.cargarOpticaDeTargetEnPanel();
         self.poblarArbolEstrellas();
         if ( !self.isHeadless )
         {
            if ( self.cachedCleanPrevBmp == null )
               self.reconstruirFondoPreview();
            self.actualizarPreviewSpikes();
         }
         return true;
      }
      catch ( e )
      {
         return false;
      }
   };

   this.ejecutarDeteccion = function( randomPick )
   {
      if ( self.targetView == null || self.targetView.isNull )
         return;
      var img = self.targetView.image;
      self.setLoadingProgress( 5, randomPick ? "Rescanning random stars..." : "Detecting brightest stars..." );
      var baseOp = self.obtenerOpticaActual();
      var det = detectBrightestStars( img, Math.round( self.maxStars ), self.sensitivitySigma, Math.round( self.minSeparation ), function( p, m ) {
         self.setLoadingProgress( p, m );
      }, !!randomPick, baseOp );
      self.detectedStars = det.stars;
      self.userClearedStars = false;
      self.editTargetKey = "ALL";
      self.bgMed = det.bgMed;
      self.bgSigma = det.bgSigma;
      self.poblarComboTarget();
      self.poblarArbolEstrellas();
      self.guardarAjustes( true );
      if ( !self.isHeadless )
      {
         if ( self.cachedCleanPrevBmp == null )
            self.reconstruirFondoPreview();
         self.actualizarPreviewSpikes();
         self.setLoadingProgress( -1, "" );
      }
   };

   this.prepararVista = function()
   {
      self.cachedCleanPrevBmp = null;
      self.cachedSpikesPrevBmp = null;
      self.fitZoom = true;
      if ( !self.restaurarEstrellasGuardadas() )
         self.ejecutarDeteccion( false );
   };

   this.ajustarZoom = function( factor, cx, cy )
   {
      if ( self.cachedCleanPrevBmp == null )
         return;
      var oldZ = self.zoomFactor;
      self.fitZoom = false;
      self.zoomFactor = Math.max( 0.1, Math.min( 10.0, factor ) );
      if ( cx !== undefined && cy !== undefined )
      {
         var imgX = ( cx - self.panX ) / oldZ;
         var imgY = ( cy - self.panY ) / oldZ;
         self.panX = Math.round( cx - imgX * self.zoomFactor );
         self.panY = Math.round( cy - imgY * self.zoomFactor );
      }
      self.actualizarInfoBar();
      self.previewCtrl.repaint();
   };

   this.detenerFlechaEstrella = function()
   {
      self.focusArrowStarId = -1;
      self.focusArrowUntil = 0;
      try
      {
         if ( self.focusArrowTimer != null )
            self.focusArrowTimer.stop();
      }
      catch ( e ) {}
   };

   this.activarFlechaEstrella = function( starId )
   {
      if ( self.isHeadless )
         return;
      self.focusArrowStarId = starId;
      self.focusArrowUntil = Date.now() + 3000;
      try
      {
         if ( typeof Timer !== "undefined" )
         {
            if ( self.focusArrowTimer == null )
            {
               self.focusArrowTimer = new Timer();
               self.focusArrowTimer.interval = 3.0;
               self.focusArrowTimer.singleShot = true;
               self.focusArrowTimer.onTimeout = function()
               {
                  self.focusArrowStarId = -1;
                  self.focusArrowUntil = 0;
                  if ( self.dialogReady && self.previewCtrl != null )
                     self.previewCtrl.repaint();
               };
            }
            self.focusArrowTimer.stop();
            self.focusArrowTimer.interval = 3.0;
            self.focusArrowTimer.start();
         }
      }
      catch ( e ) {}
   };

   this.enfocarEstrella = function( starId )
   {
      if ( self.isHeadless || self.cachedCleanPrevBmp == null || self.previewCtrl == null )
         return;
      var targetStar = null;
      for ( var i = 0; i < self.detectedStars.length; ++i )
      {
         if ( self.detectedStars[i].id == starId )
         {
            targetStar = self.detectedStars[i];
            break;
         }
      }
      if ( targetStar == null )
         return;
      var cw = self.previewCtrl.width;
      var ch = self.previewCtrl.height;
      if ( cw <= 12 || ch <= 12 )
         return;
      var vw = Math.max( 1, self.cachedCleanPrevBmp.width );
      var vh = Math.max( 1, self.cachedCleanPrevBmp.height );
      var fitZ = Math.max( 0.05, Math.min( ( cw - 8 ) / vw, ( ch - 8 ) / vh ) );
      var desiredZ = Math.min( 4.0, Math.max( 1.25, fitZ * 2.4 ) );
      if ( self.fitZoom || self.zoomFactor < desiredZ )
         self.zoomFactor = desiredZ;
      self.fitZoom = false;
      self.panX = Math.round( cw * 0.5 - ( targetStar.x * self.previewScale ) * self.zoomFactor );
      self.panY = Math.round( ch * 0.5 - ( targetStar.y * self.previewScale ) * self.zoomFactor );
      self.activarFlechaEstrella( starId );
      self.actualizarInfoBar();
      self.previewCtrl.repaint();
   };

   // === HEADER TABLE (Exact FramedSignatureGeneratorPro Look & Colors) ===
   var headerFrame = new Frame( this );
   headerFrame.frameStyle = FS_FLAT;
   var headerSizer = new VerticalSizer();
   headerSizer.margin = 0;
   var lblHeaderTable = new Label( headerFrame );
   aplicarFuenteUI( lblHeaderTable, 7, false, false );
   lblHeaderTable.useRichText = true;
   lblHeaderTable.wordWrapping = true;
   lblHeaderTable.text =
      "<table width='100%' border='1' cellspacing='0' cellpadding='3' style='border-collapse: collapse; border-color: #808080;'>" +
         "<tr bgcolor='#D9F0FD'>" +
            "<td align='center' style='color: #570069; font-size: 8.5pt;'><span style='font-size: 8.5pt;'><b><font color='#570069'>" + SCRIPT_TITULO + " " + SCRIPT_VERSION + "</font></b></span></td>" +
         "</tr>" +
         "<tr bgcolor='#EAEAEA'>" +
            "<td align='left' style='color: #000000; font-size: 7pt;'><span style='font-size: 7pt;'>" +
               SCRIPT_INFO_1 + "<br>" +
               SCRIPT_INFO_11 + "<br>" +
               SCRIPT_INFO_2 + "<br>" +
               SCRIPT_INFO_3 + "<br><br>" +
               SCRIPT_AUTOR + "<br>" +
               SCRIPT_CONTRIB + "<br>&nbsp;" +
            "</span></td>" +
         "</tr>" +
      "</table>";
   headerSizer.add( lblHeaderTable );
   headerFrame.sizer = headerSizer;

   // === TARGET VIEW SELECTOR ===
   this.viewList = new ViewList( this );
   aplicarFuenteUI( this.viewList, UI_FONT_PT, false, false );
   this.viewList.getMainViews();
   if ( this.targetView != null && !this.targetView.isNull )
      this.viewList.currentView = this.targetView;
   else
      this.targetView = this.viewList.currentView;
   this.viewList.onViewSelected = function( v )
   {
      self.dialogReady = true;
      self.targetView = v;
      self.prepararVista();
   };

   var rowView = new HorizontalSizer();
   rowView.spacing = 6;
   rowView.add( lbl( this, "Target View:", false ) );
   rowView.add( this.viewList, 100 );

   // Measure uniform left label column width
   var probe = new Label( this );
   aplicarFuenteUI( probe, UI_FONT_PT, false, false );
   var labelTexts = new Array(
      "Max Bright Stars:", "Sensitivity (Sigma):", "Min Separation (px):",
      "Configure Target:", "Spike Count:", "Spike Length (%):", "Rotation Angle (deg):",
      "Contrast / Intensity (%):", "Spike Thickness (px):", "Axial Falloff (%):",
      "Halo / Glow (%):", "Rainbow Dispersion (%):", "Image State:"
   );
   var LBL_W = 148;
   for ( var li = 0; li < labelTexts.length; ++li )
      LBL_W = Math.max( LBL_W, probe.font.width( labelTexts[li] ) + 14 );
   probe.hide();

   function makeNumCtrl( parent, text, minV, maxV, prec, initV, onChg )
   {
      var nc = new NumericControl( parent );
      aplicarFuenteUI( nc.label, UI_FONT_PT, false, false );
      aplicarFuenteUI( nc.edit, UI_FONT_PT, false, false );
      nc.label.text = text;
      nc.label.setMinWidth( LBL_W );
      nc.label.setFixedWidth( LBL_W );
      nc.label.textAlignment = TA_LEFT | TA_VERT_CENTER;
      nc.setRange( minV, maxV );
      nc.slider.setRange( 0, 200 );
      nc.slider.setFixedWidth( 165 );
      nc.edit.setFixedWidth( 52 );
      nc.setPrecision( prec );
      nc.setValue( initV );
      nc.onValueUpdated = onChg;
      return nc;
   }

   // === GROUP 1: STAR DETECTION & IMAGE STATE ===
   var gDet = new GroupBox( this );
   aplicarFuenteUI( gDet, UI_FONT_PT, false, false );
   gDet.title = "Image State & Brightest Star Detection";
   var sDet = new VerticalSizer();
   sDet.margin = 6;
   sDet.spacing = 4;

   var lState = lbl( this, "Image State:", false );
   lState.setFixedWidth( LBL_W );
   this.cbState = new ComboBox( this );
   aplicarFuenteUI( this.cbState, UI_FONT_PT, false, false );
   this.cbState.addItem( "Stretched (Non-Linear)" );
   this.cbState.addItem( "Unstretched (Linear)" );
   this.cbState.currentItem = this.imageState;
   this.cbState.onItemSelected = function( idx )
   {
      self.dialogReady = true;
      self.imageState = idx;
      if ( idx == 1 )
         self.autoStfPreview = true;
      self.guardarAjustes( false );
      self.actualizarEstiloBotones();
      self.reconstruirFondoPreview();
      self.actualizarPreviewSpikes();
   };

   this.btnAutoStf = new PushButton( this );
   this.btnAutoStf.text = "Auto-STF";
   this.btnAutoStf.toolTip = "Toggle automatic STF stretch for previewing unstretched (linear) images.";
   this.btnAutoStf.setMinWidth( 96 );
   this.btnAutoStf.onClick = function()
   {
      self.dialogReady = true;
      self.autoStfPreview = !self.autoStfPreview;
      self.guardarAjustes( false );
      self.actualizarEstiloBotones();
      self.reconstruirFondoPreview();
      self.actualizarPreviewSpikes();
   };

   var rState = new HorizontalSizer();
   rState.spacing = 6;
   rState.add( lState );
   rState.add( this.cbState, 100 );
   rState.add( this.btnAutoStf );

   this.ncMaxStars = makeNumCtrl( this, "Max Bright Stars:", 1, 100, 0, this.maxStars, function( v ) { self.maxStars = Math.round( v ); self.guardarAjustes( false ); } );
   this.ncSigma    = makeNumCtrl( this, "Sensitivity (Sigma):", 2.5, 25.0, 1, this.sensitivitySigma, function( v ) { self.sensitivitySigma = v; self.guardarAjustes( false ); } );
   this.ncMinSep   = makeNumCtrl( this, "Min Separation (px):", 6, 120, 0, this.minSeparation, function( v ) { self.minSeparation = Math.round( v ); self.guardarAjustes( false ); } );

   var btnDetect = makePaddedBtn( this, "Detect Stars", ":/icons/find.png" );
   btnDetect.styleSheet = "QPushButton { font-size: 8pt; padding: 3px 10px; background-color: #1F5E78; color: #FFFFFF; font-weight: bold; }";
   btnDetect.onClick = function() { self.dialogReady = true; self.guardarAjustes( false ); self.ejecutarDeteccion( false ); };

   var btnRandom = makePaddedBtn( this, "Random Rescan", ":/icons/reload.png" );
   btnRandom.toolTip = "Rescan and pick a random subset of detected bright stars in the image.";
   btnRandom.styleSheet = "QPushButton { font-size: 8pt; padding: 3px 10px; background-color: #7A5B14; color: #FFFFFF; font-weight: bold; }";
   btnRandom.onClick = function() { self.dialogReady = true; self.guardarAjustes( false ); self.ejecutarDeteccion( true ); };

   this.btnMarkers = new PushButton( this );
   this.btnMarkers.text = "Markers [ON]";
   this.btnMarkers.setMinWidth( 96 );
   this.btnMarkers.onClick = function()
   {
      self.showMarkers = !self.showMarkers;
      self.guardarAjustes();
      self.actualizarEstiloBotones();
      self.previewCtrl.repaint();
   };

   var rDetBtns = new HorizontalSizer();
   rDetBtns.spacing = 6;
   rDetBtns.add( btnDetect );
   rDetBtns.add( btnRandom );
   rDetBtns.add( this.btnMarkers );
   rDetBtns.addStretch();

   sDet.add( rState );
   sDet.add( this.ncMaxStars );
   sDet.add( this.ncSigma );
   sDet.add( this.ncMinSep );
   sDet.add( rDetBtns );
   gDet.sizer = sDet;

   // === GROUP 2: NEWTONIAN DIFFRACTION OPTICS (PER-STAR / GROUP TARGETED) ===
   var gOpt = new GroupBox( this );
   aplicarFuenteUI( gOpt, UI_FONT_PT, false, false );
   gOpt.title = "Newtonian Diffraction Spike Optics (Per-Star / Group)";
   var sOpt = new VerticalSizer();
   sOpt.margin = 6;
   sOpt.spacing = 4;

   var lTarget = lbl( this, "Configure Target:", false );
   lTarget.setFixedWidth( LBL_W );
   aplicarFuenteUI( lTarget, UI_FONT_PT, true, false );
   this.cbEditTarget = new ComboBox( this );
   aplicarFuenteUI( this.cbEditTarget, UI_FONT_PT, false, false );
   this.cbEditTarget.addItem( "All Stars (0)" );
   this.editTargetKeys.push( "ALL" );
   this.cbEditTarget.currentItem = 0;
   this.cbEditTarget.toolTip = "Choose whether optics sliders configure All Stars, a tracked Group, or a single Individual Star.";
   this.cbEditTarget.onItemSelected = function( idx )
   {
      if ( self.syncingControls || idx < 0 || idx >= self.editTargetKeys.length )
         return;
      self.editTargetKey = self.editTargetKeys[idx];
      self.cargarOpticaDeTargetEnPanel();
      self.refrescarTextosArbolEstrellas();
      self.guardarAjustes( true );
      if ( self.editTargetKey.indexOf( "STAR:" ) == 0 )
         self.enfocarEstrella( parseInt( self.editTargetKey.substring( 5 ), 10 ) );
      else
         self.previewCtrl.repaint();
   };
   var rTarget = new HorizontalSizer();
   rTarget.spacing = 6;
   rTarget.add( lTarget );
   rTarget.add( this.cbEditTarget, 100 );

   var lCount = lbl( this, "Spike Count:", false );
   lCount.setFixedWidth( LBL_W );
   this.cbSpikes = new ComboBox( this );
   aplicarFuenteUI( this.cbSpikes, UI_FONT_PT, false, false );
   this.cbSpikes.addItem( "2 Spikes (Single Vane)" );
   this.cbSpikes.addItem( "4 Spikes (Standard Newtonian Cross)" );
   this.cbSpikes.addItem( "6 Spikes (Tri-Vane Spider)" );
   this.cbSpikes.addItem( "8 Spikes (Double Cross)" );
   this.cbSpikes.currentItem = this.spikeCountIdx;
   this.cbSpikes.onItemSelected = function( idx )
   {
      if ( self.syncingControls ) return;
      self.spikeCountIdx = idx;
      self.aplicarOpticaATarget( true );
   };
   var rCount = new HorizontalSizer();
   rCount.spacing = 6;
   rCount.add( lCount );
   rCount.add( this.cbSpikes, 100 );

   this.ncLen  = makeNumCtrl( this, "Spike Length (%):",       10, 300, 0, this.spikeLength,    function( v ) { if ( self.syncingControls ) return; self.spikeLength = v; self.aplicarOpticaATarget( false ); } );
   this.ncAng  = makeNumCtrl( this, "Rotation Angle (deg):",    0, 180, 0, this.spikeAngle,     function( v ) { if ( self.syncingControls ) return; self.spikeAngle = v; self.aplicarOpticaATarget( false ); } );
   this.ncCon  = makeNumCtrl( this, "Contrast / Intensity (%):", 10, 200, 0, this.spikeContrast, function( v ) { if ( self.syncingControls ) return; self.spikeContrast = v; self.aplicarOpticaATarget( false ); } );
   this.ncThk  = makeNumCtrl( this, "Spike Thickness (px):",  0.5, 6.0, 1, this.spikeThickness, function( v ) { if ( self.syncingControls ) return; self.spikeThickness = v; self.aplicarOpticaATarget( false ); } );
   this.ncFal  = makeNumCtrl( this, "Axial Falloff (%):",      10, 100, 0, this.spikeFalloff,   function( v ) { if ( self.syncingControls ) return; self.spikeFalloff = v; self.aplicarOpticaATarget( false ); } );
   this.ncHalo = makeNumCtrl( this, "Halo / Glow (%):",         0, 100, 0, this.haloIntensity,  function( v ) { if ( self.syncingControls ) return; self.haloIntensity = v; self.aplicarOpticaATarget( false ); } );
   this.ncDisp = makeNumCtrl( this, "Rainbow Dispersion (%):",  0, 100, 0, this.dispersion,     function( v ) { if ( self.syncingControls ) return; self.dispersion = v; self.aplicarOpticaATarget( false ); } );

   this.chkMatchColor = new CheckBox( this );
   aplicarFuenteUI( this.chkMatchColor, UI_FONT_PT, false, false );
   this.chkMatchColor.text = "Match Each Star Color";
   this.chkMatchColor.checked = this.matchStarColor;
   this.chkMatchColor.onCheck = function( c )
   {
      if ( self.syncingControls ) return;
      self.matchStarColor = c;
      self.cbTintColor.enabled = !c;
      self.aplicarOpticaATarget( true );
   };

   this.cbTintColor = new ColorComboBox( this );
   aplicarFuenteUI( this.cbTintColor, UI_FONT_PT, false, false );
   this.cbTintColor.currentColor = this.customColor;
   this.cbTintColor.setFixedWidth( calcColorComboWidth( this.cbTintColor, 96 ) );
   this.cbTintColor.enabled = !this.matchStarColor;
   this.cbTintColor.onColorSelected = function( c )
   {
      if ( self.syncingControls ) return;
      self.customColor = ( c !== undefined ) ? c : self.cbTintColor.currentColor;
      self.aplicarOpticaATarget( true );
   };

   var rColor = new HorizontalSizer();
   rColor.spacing = 6;
   rColor.add( this.chkMatchColor );
   rColor.addSpacing( 6 );
   rColor.add( lbl( this, "Tint:", false ) );
   rColor.add( this.cbTintColor );
   rColor.addStretch();

   var lOut = lbl( this, "Output:", false );
   lOut.setFixedWidth( LBL_W );
   this.cbOut = new ComboBox( this );
   aplicarFuenteUI( this.cbOut, UI_FONT_PT, false, false );
   this.cbOut.addItem( "Apply Directly to Target View" );
   this.cbOut.addItem( "Create New Image Window" );
   this.cbOut.currentItem = this.outputMode;
   this.cbOut.onItemSelected = function( idx ) { self.outputMode = idx; self.guardarAjustes( false ); };

   var rOut = new HorizontalSizer();
   rOut.spacing = 6;
   rOut.add( lOut );
   rOut.add( this.cbOut, 100 );

   sOpt.add( rTarget );
   sOpt.add( rCount );
   sOpt.add( this.ncLen );
   sOpt.add( this.ncAng );
   sOpt.add( this.ncCon );
   sOpt.add( this.ncThk );
   sOpt.add( this.ncFal );
   sOpt.add( this.ncHalo );
   sOpt.add( this.ncDisp );
   sOpt.add( rColor );
   sOpt.add( rOut );
   gOpt.sizer = sOpt;

   var leftContainer = new Control( this );
   leftContainer.setFixedWidth( 500 );
   var leftPanel = new VerticalSizer();
   leftPanel.spacing = 5;
   leftPanel.add( headerFrame );
   leftPanel.add( rowView );
   leftPanel.add( gDet );
   leftPanel.add( gOpt );
   leftPanel.addStretch();
   leftContainer.sizer = leftPanel;

   // === RIGHT PANEL: INTERACTIVE PREVIEW & STAR GROUPS SHOW LIST ===
   var gPrev = new GroupBox( this );
   aplicarFuenteUI( gPrev, UI_FONT_PT, false, false );
   gPrev.title = "Preview (Left-Click: Toggle | Double-Click: Edit Star | Right-Click / Shift+Click: Add Individual Star)";
   var sPrev = new VerticalSizer();
   sPrev.margin = 6;
   sPrev.spacing = 5;

   var rPreTop = new HorizontalSizer();
   rPreTop.spacing = 4;
   this.lblInfoPrev = lbl( this, "", false );

   this.btnDeleteAll = makePaddedBtn( this, "Delete All", null, 74 );
   this.btnDeleteAll.toolTip = "Delete all stars from the preview so you can add custom individual stars or rescan.";
   this.btnDeleteAll.styleSheet = "QPushButton { font-size: 8pt; padding: 3px 8px; background-color: #7A2424; color: #FFFFFF; font-weight: bold; }";
   this.btnDeleteAll.onClick = function()
   {
      self.detectedStars = new Array();
      self.userClearedStars = true;
      self.editTargetKey = "ALL";
      self.poblarComboTarget();
      self.poblarArbolEstrellas();
      self.guardarAjustes( true );
      self.actualizarPreviewSpikes();
   };

   this.btnBefore = new PushButton( this );
   this.btnBefore.text = "Before / After";
   this.btnBefore.setMinWidth( 92 );
   this.btnBefore.onClick = function()
   {
      self.showBefore = !self.showBefore;
      self.actualizarEstiloBotones();
      self.actualizarInfoBar();
      self.previewCtrl.repaint();
   };

   var bZIn = new PushButton( this );
   bZIn.text = "+";
   aplicarFuentePequenaBoton( bZIn, false );
   bZIn.styleSheet = BTN_ZOOM_CSS;
   bZIn.setMinWidth( 26 );
   bZIn.onClick = function() { self.ajustarZoom( self.zoomFactor * 1.25 ); };

   var bZOut = new PushButton( this );
   bZOut.text = "-";
   aplicarFuentePequenaBoton( bZOut, false );
   bZOut.styleSheet = BTN_ZOOM_CSS;
   bZOut.setMinWidth( 26 );
   bZOut.onClick = function() { self.ajustarZoom( self.zoomFactor / 1.25 ); };

   var bZFit = new PushButton( this );
   bZFit.text = "Fit";
   aplicarFuentePequenaBoton( bZFit, false );
   bZFit.styleSheet = BTN_ZOOM_CSS;
   bZFit.setMinWidth( 40 );
   bZFit.onClick = function() { self.fitZoom = true; self.previewCtrl.repaint(); };

   var bZ100 = new PushButton( this );
   bZ100.text = "1:1";
   aplicarFuentePequenaBoton( bZ100, false );
   bZ100.styleSheet = BTN_ZOOM_CSS;
   bZ100.setMinWidth( 40 );
   bZ100.onClick = function() { self.ajustarZoom( 1.0 ); };

   rPreTop.add( this.lblInfoPrev );
   rPreTop.addStretch();
   rPreTop.add( this.btnDeleteAll );
   rPreTop.add( this.btnBefore );
   rPreTop.add( bZIn );
   rPreTop.add( bZOut );
   rPreTop.add( bZFit );
   rPreTop.add( bZ100 );

   // Collapsible Hierarchical Star & Group Show List
   var rStarFilterTop = new HorizontalSizer();
   rStarFilterTop.spacing = 4;
   var lblStarHint = lbl( this, "Stars & Groups (Click to Configure):", false );
   aplicarFuenteUI( lblStarHint, UI_FONT_PT, true, false );

   this.btnToggleList = new PushButton( this );
   this.btnToggleList.text = this.starListCollapsed ? "Show List" : "Hide List";
   aplicarFuentePequenaBoton( this.btnToggleList, false );
   this.btnToggleList.styleSheet = BTN_ZOOM_CSS;
   this.btnToggleList.setMinWidth( 68 );
   this.btnToggleList.onClick = function()
   {
      self.starListCollapsed = !self.starListCollapsed;
      self.treeStars.visible = !self.starListCollapsed;
      self.btnToggleList.text = self.starListCollapsed ? "Show List" : "Hide List";
      self.guardarAjustes( false );
      self.previewCtrl.repaint();
   };

   var btnGroupChecked = new PushButton( this );
   btnGroupChecked.text = "Group Checked";
   btnGroupChecked.toolTip = "Create a new tracked group from all currently checked stars (1 or more).";
   aplicarFuentePequenaBoton( btnGroupChecked, false );
   btnGroupChecked.styleSheet = "QPushButton { font-size: 8pt; padding: 3px 6px; background-color: #1F5E78; color: #FFFFFF; }";
   btnGroupChecked.setMinWidth( 86 );
   btnGroupChecked.onClick = function()
   {
      var checkedCount = 0;
      for ( var i = 0; i < self.detectedStars.length; ++i )
         if ( self.detectedStars[i].selected )
            ++checkedCount;
      if ( checkedCount == 0 )
         return;
      var newGrp = nextUniqueGroupName( self.detectedStars, "Group " );
      for ( var i = 0; i < self.detectedStars.length; ++i )
         if ( self.detectedStars[i].selected )
            self.detectedStars[i].groupId = newGrp;
      self.editTargetKey = "GROUP:" + newGrp;
      self.poblarComboTarget();
      self.cargarOpticaDeTargetEnPanel();
      self.poblarArbolEstrellas();
      self.guardarAjustes( true );
      self.actualizarPreviewSpikes();
   };

   var btnSplitSolo = new PushButton( this );
   btnSplitSolo.text = "Split Solo";
   btnSplitSolo.toolTip = "Move the currently targeted star into its own 1-star Individual group.";
   aplicarFuentePequenaBoton( btnSplitSolo, false );
   btnSplitSolo.styleSheet = BTN_ZOOM_CSS;
   btnSplitSolo.setMinWidth( 64 );
   btnSplitSolo.onClick = function()
   {
      if ( self.editTargetKey.indexOf( "STAR:" ) != 0 )
         return;
      var targetId = parseInt( self.editTargetKey.substring( 5 ), 10 );
      for ( var i = 0; i < self.detectedStars.length; ++i )
      {
         if ( self.detectedStars[i].id == targetId )
         {
            self.detectedStars[i].groupId = nextUniqueGroupName( self.detectedStars, "Individual #" );
            self.poblarComboTarget();
            self.poblarArbolEstrellas();
            self.guardarAjustes( true );
            self.previewCtrl.repaint();
            return;
         }
      }
   };

   var btnDelTarget = new PushButton( this );
   btnDelTarget.text = "Del Target";
   btnDelTarget.toolTip = "Delete the currently selected Star or Group target.";
   aplicarFuentePequenaBoton( btnDelTarget, false );
   btnDelTarget.styleSheet = BTN_ZOOM_CSS;
   btnDelTarget.setMinWidth( 66 );
   btnDelTarget.onClick = function()
   {
      if ( self.detectedStars.length == 0 )
         return;
      if ( self.editTargetKey == "ALL" )
      {
         self.detectedStars = new Array();
         self.userClearedStars = true;
      }
      else
      {
         var kept = new Array();
         for ( var i = 0; i < self.detectedStars.length; ++i )
         {
            if ( !isStarTargeted( self.detectedStars[i], self.editTargetKey ) )
               kept.push( self.detectedStars[i] );
         }
         self.detectedStars = kept;
         self.userClearedStars = ( kept.length == 0 );
      }
      self.editTargetKey = "ALL";
      self.poblarComboTarget();
      self.poblarArbolEstrellas();
      self.guardarAjustes( true );
      self.actualizarPreviewSpikes();
   };

   var btnSelAll = new PushButton( this );
   btnSelAll.text = "Select All";
   aplicarFuentePequenaBoton( btnSelAll, false );
   btnSelAll.styleSheet = BTN_ZOOM_CSS;
   btnSelAll.setMinWidth( 66 );
   btnSelAll.onClick = function()
   {
      for ( var i = 0; i < self.detectedStars.length; ++i )
         self.detectedStars[i].selected = true;
      self.refrescarTextosArbolEstrellas();
      self.guardarAjustes( true );
      self.actualizarPreviewSpikes();
   };

   var btnDeselAll = new PushButton( this );
   btnDeselAll.text = "Deselect All";
   aplicarFuentePequenaBoton( btnDeselAll, false );
   btnDeselAll.styleSheet = BTN_ZOOM_CSS;
   btnDeselAll.setMinWidth( 74 );
   btnDeselAll.onClick = function()
   {
      for ( var i = 0; i < self.detectedStars.length; ++i )
         self.detectedStars[i].selected = false;
      self.refrescarTextosArbolEstrellas();
      self.guardarAjustes( true );
      self.actualizarPreviewSpikes();
   };

   rStarFilterTop.add( lblStarHint );
   rStarFilterTop.add( this.btnToggleList );
   rStarFilterTop.addStretch();
   rStarFilterTop.add( btnGroupChecked );
   rStarFilterTop.add( btnSplitSolo );
   rStarFilterTop.add( btnDelTarget );
   rStarFilterTop.add( btnSelAll );
   rStarFilterTop.add( btnDeselAll );

   this.treeStars = new TreeBox( this );
   aplicarFuenteUI( this.treeStars, UI_FONT_PT, false, false );
   this.treeStars.headerVisible = false;
   this.treeStars.rootDecoration = false;
   this.treeStars.setFixedHeight( 124 );
   this.treeStars.visible = !this.starListCollapsed;
   this.treeStars.onNodeUpdated = function( node, col )
   {
      if ( self.updatingTreeStars || node == null )
         return;
      self.lastNodeUpdatedTime = Date.now();
      var meta = self.obtenerMetaNodoArbol( node );
      if ( meta == null )
         return;
      if ( meta.kind == "GROUP" )
      {
         var gName = meta.groupId;
         var chk = !!node.checked;
         for ( var i = 0; i < self.detectedStars.length; ++i )
            if ( self.detectedStars[i].groupId == gName )
               self.detectedStars[i].selected = chk;
         self.refrescarTextosArbolEstrellas();
         self.guardarAjustes( true );
         self.actualizarPreviewSpikes();
      }
      else if ( meta.kind == "STAR" )
      {
         var idx = meta.starIndex;
         if ( idx !== undefined && idx >= 0 && idx < self.detectedStars.length )
         {
            if ( self.detectedStars[idx].selected !== node.checked )
            {
               self.detectedStars[idx].selected = !!node.checked;
               self.refrescarTextosArbolEstrellas();
               self.guardarAjustes( true );
               self.actualizarPreviewSpikes();
            }
         }
      }
   };
   this.treeStars.onNodeClicked = function( node, col )
   {
      if ( self.updatingTreeStars || node == null )
         return;
      var meta = self.obtenerMetaNodoArbol( node );
      if ( meta == null )
         return;
      if ( meta.kind == "GROUP" )
      {
         self.editTargetKey = "GROUP:" + meta.groupId;
         self.seleccionarEnComboTarget( self.editTargetKey );
         self.cargarOpticaDeTargetEnPanel();
         self.refrescarTextosArbolEstrellas();
         self.guardarAjustes( true );
         self.previewCtrl.repaint();
      }
      else if ( meta.kind == "STAR" )
      {
         self.editTargetKey = "STAR:" + meta.starId;
         self.seleccionarEnComboTarget( self.editTargetKey );
         self.cargarOpticaDeTargetEnPanel();
         self.refrescarTextosArbolEstrellas();
         self.guardarAjustes( true );
         self.enfocarEstrella( meta.starId );
      }
   };

   // Progress Bar (Exact FramedSignatureGeneratorPro style)
   this.progressBarCtrl = new Control( this );
   this.progressBarCtrl.setFixedHeight( 18 );
   this.progressBarCtrl.visible = false;
   this.progressBarCtrl.onPaint = function()
   {
      var g = createGraphics( this );
      try
      {
         var w = this.width, h = this.height;
         g.fillRect( 0, 0, w, h, new Brush( 0xFF222222 ) );
         g.pen = new Pen( 0xFF4A4A4A );
         g.drawRect( 0, 0, w - 1, h - 1 );
         var fillW = Math.round( ( w - 2 ) * ( self.loadProgressPct / 100.0 ) );
         if ( fillW > 0 )
            g.fillRect( 1, 1, Math.min( w - 1, 1 + fillW ), h - 1, new Brush( 0xFF1F6E8C ) );
         g.font = crearFuente( resolverFamiliaUI( self ), UI_FONT_PT, false, false );
         g.pen = new Pen( 0xFFFFFFFF );
         var ascent = ( g.font && g.font.ascent ) ? g.font.ascent : 9;
         var txt = self.loadProgressMsg + " (" + self.loadProgressPct + "%)";
         g.drawText( 10, Math.round( ( h + ascent ) / 2 ) - 1, txt );
      }
      finally
      {
         g.end();
      }
   };

   // Preview Canvas Control
   this.previewCtrl = new Control( this );
   this.previewCtrl.setMinSize( 560, 420 );

   this.previewCtrl.onMouseWheel = function( x, y, delta )
   {
      var factor = ( delta > 0 ) ? 1.15 : ( 1.0 / 1.15 );
      self.ajustarZoom( self.zoomFactor * factor, x, y );
   };

   this.previewCtrl.onMousePress = function( x, y, button, buttons, modifiers )
   {
      if ( self.cachedCleanPrevBmp == null || self.targetView == null || self.targetView.isNull )
         return;

      // Right-click or Shift+Left-Click adds an independent individual star with its own optics
      var isShift = ( modifiers !== undefined && ( modifiers & KM_SHIFT ) != 0 );
      if ( button == MB_RIGHT || ( button == MB_LEFT && isShift ) )
      {
         if ( self.zoomFactor <= 0 || self.previewScale <= 0 )
            return;
         var prevX = ( x - self.panX ) / self.zoomFactor;
         var prevY = ( y - self.panY ) / self.zoomFactor;
         var imgX = prevX / self.previewScale;
         var imgY = prevY / self.previewScale;
         var img = self.targetView.image;
         if ( imgX >= 2 && imgX < img.width - 2 && imgY >= 2 && imgY < img.height - 2 )
         {
            var nextId = 1;
            for ( var k = 0; k < self.detectedStars.length; ++k )
               if ( self.detectedStars[k].id >= nextId )
                  nextId = self.detectedStars[k].id + 1;
            var newSt = measureStarAt( img, imgX, imgY, self.bgMed, self.bgSigma );
            newSt.id = nextId;
            newSt.manual = true;
            newSt.relStrength = 0.72;
            newSt.groupId = nextUniqueGroupName( self.detectedStars, "Individual #" );
            newSt.optics = cloneOpticsObj( self.obtenerOpticaActual(), null );
            newSt.label = "Star #" + nextId + " (" + Math.round( newSt.x ) + ", " + Math.round( newSt.y ) + ") R=" + newSt.radius.toFixed( 1 ) + "px";
            self.detectedStars.push( newSt );
            self.userClearedStars = false;
            self.editTargetKey = "STAR:" + newSt.id;
            self.poblarComboTarget();
            self.cargarOpticaDeTargetEnPanel();
            self.poblarArbolEstrellas();
            self.guardarAjustes( true );
            self.actualizarPreviewSpikes();
         }
         return;
      }

      if ( button == MB_LEFT )
      {
         self.dragMode = 1;
         self.dragStartX = x;
         self.dragStartY = y;
         self.origPanX = self.panX;
         self.origPanY = self.panY;
         self.movedDuringDrag = false;
      }
   };

   this.previewCtrl.onMouseMove = function( x, y )
   {
      if ( self.dragMode == 1 )
      {
         var dist = Math.abs( x - self.dragStartX ) + Math.abs( y - self.dragStartY );
         if ( dist > 4 )
            self.movedDuringDrag = true;
         if ( self.movedDuringDrag )
         {
            self.fitZoom = false;
            self.panX = self.origPanX + ( x - self.dragStartX );
            self.panY = self.origPanY + ( y - self.dragStartY );
            self.previewCtrl.repaint();
         }
      }
   };

   this.previewCtrl.onMouseRelease = function( x, y, button )
   {
      var wasClick = ( self.dragMode == 1 && !self.movedDuringDrag );
      self.dragMode = 0;
      if ( !wasClick || self.cachedCleanPrevBmp == null )
         return;

      // Single-click toggles star; quick double-click selects star as Configure Target
      var bestIdx = -1;
      var bestDist = 18.0;
      for ( var i = 0; i < self.detectedStars.length; ++i )
      {
         var st = self.detectedStars[i];
         var sx = self.panX + ( st.x * self.previewScale ) * self.zoomFactor;
         var sy = self.panY + ( st.y * self.previewScale ) * self.zoomFactor;
         var d = Math.sqrt( ( sx - x ) * ( sx - x ) + ( sy - y ) * ( sy - y ) );
         if ( d < bestDist )
         {
            bestDist = d;
            bestIdx = i;
         }
      }
      if ( bestIdx >= 0 )
      {
         var hit = self.detectedStars[bestIdx];
         var now = Date.now();
         if ( self.lastStarClickId == hit.id && ( now - self.lastStarClickTime ) <= 450 )
         {
            self.lastStarClickId = -1;
            self.lastStarClickTime = 0;
            hit.selected = true;
            self.editTargetKey = "STAR:" + hit.id;
            self.seleccionarEnComboTarget( self.editTargetKey );
            self.cargarOpticaDeTargetEnPanel();
            self.refrescarTextosArbolEstrellas();
            self.guardarAjustes( true );
            self.activarFlechaEstrella( hit.id );
            self.actualizarPreviewSpikes();
         }
         else
         {
            self.lastStarClickId = hit.id;
            self.lastStarClickTime = now;
            hit.selected = !hit.selected;
            self.refrescarTextosArbolEstrellas();
            self.guardarAjustes( true );
            self.actualizarPreviewSpikes();
         }
      }
   };

   this.previewCtrl.onPaint = function()
   {
      self.dialogReady = true;
      var g = createGraphics( this );
      try
      {
         var w = this.width, h = this.height;
         g.fillRect( 0, 0, w, h, new Brush( 0xFF141414 ) );
         var bmpToShow = self.showBefore ? self.cachedCleanPrevBmp : ( self.cachedSpikesPrevBmp != null ? self.cachedSpikesPrevBmp : self.cachedCleanPrevBmp );
         if ( bmpToShow != null )
         {
            var vw = bmpToShow.width, vh = bmpToShow.height;
            if ( self.fitZoom && vw > 0 && vh > 0 && w > 12 && h > 12 )
            {
               self.zoomFactor = Math.max( 0.05, Math.min( ( w - 8 ) / vw, ( h - 8 ) / vh ) );
               self.panX = Math.round( ( w - vw * self.zoomFactor ) / 2 );
               self.panY = Math.round( ( h - vh * self.zoomFactor ) / 2 );
               self.actualizarInfoBar();
            }
            var dw = Math.max( 1, Math.round( vw * self.zoomFactor ) );
            var dh = Math.max( 1, Math.round( vh * self.zoomFactor ) );
            drawBitmapScaledSafe( g, self.panX, self.panY, self.panX + dw, self.panY + dh, bmpToShow );

            if ( self.showMarkers )
            {
               try { g.antialiasing = true; } catch ( eAa ) {}
               var hasSpecificTarget = ( self.editTargetKey != null && self.editTargetKey != "ALL" );
               for ( var i = 0; i < self.detectedStars.length; ++i )
               {
                  var st = self.detectedStars[i];
                  var sx = Math.round( self.panX + ( st.x * self.previewScale ) * self.zoomFactor );
                  var sy = Math.round( self.panY + ( st.y * self.previewScale ) * self.zoomFactor );
                  var targeted = hasSpecificTarget && isStarTargeted( st, self.editTargetKey );
                  var rad = Math.round( Math.max( 7, Math.min( 24, st.radius * self.previewScale * self.zoomFactor + ( targeted ? 7 : 5 ) ) ) );
                  if ( targeted )
                  {
                     g.pen = new Pen( 0xFFFBBF24, 2 );
                     g.drawEllipse( sx - rad, sy - rad, sx + rad, sy + rad );
                  }
                  else if ( st.selected )
                  {
                     g.pen = new Pen( 0xC87CE8FF, 1 );
                     g.drawEllipse( sx - rad, sy - rad, sx + rad, sy + rad );
                  }
                  else
                  {
                     g.pen = new Pen( 0xA8FF5A5A, 1 );
                     g.drawEllipse( sx - rad, sy - rad, sx + rad, sy + rad );
                     g.drawLine( sx - 4, sy - 4, sx + 4, sy + 4 );
                     g.drawLine( sx + 4, sy - 4, sx - 4, sy + 4 );
                  }
               }
            }

            // Highly visible yellow pointer arrow for 3 seconds on focused/selected star
            if ( self.focusArrowStarId >= 0 && Date.now() < self.focusArrowUntil )
            {
               var arrowStar = null;
               for ( var ai = 0; ai < self.detectedStars.length; ++ai )
               {
                  if ( self.detectedStars[ai].id == self.focusArrowStarId )
                  {
                     arrowStar = self.detectedStars[ai];
                     break;
                  }
               }
               if ( arrowStar != null )
               {
                  try { g.antialiasing = true; } catch ( eAa2 ) {}
                  var asx = Math.round( self.panX + ( arrowStar.x * self.previewScale ) * self.zoomFactor );
                  var asy = Math.round( self.panY + ( arrowStar.y * self.previewScale ) * self.zoomFactor );
                  var arad = Math.round( Math.max( 11, Math.min( 28, arrowStar.radius * self.previewScale * self.zoomFactor + 8 ) ) );
                  var dirX = ( asx < 115 ) ? 0.7071 : -0.7071;
                  var dirY = ( asy < 115 ) ? 0.7071 : -0.7071;
                  var tipDist = arad + 6;
                  var shaftLen = 62;
                  var tipX = Math.round( asx + dirX * tipDist );
                  var tipY = Math.round( asy + dirY * tipDist );
                  var tailX = Math.round( asx + dirX * ( tipDist + shaftLen ) );
                  var tailY = Math.round( asy + dirY * ( tipDist + shaftLen ) );

                  var backAng = Math.atan2( tailY - tipY, tailX - tipX );
                  var headLen = 24;
                  var spread = 0.50;
                  var w1x = Math.round( tipX + Math.cos( backAng + spread ) * headLen );
                  var w1y = Math.round( tipY + Math.sin( backAng + spread ) * headLen );
                  var w2x = Math.round( tipX + Math.cos( backAng - spread ) * headLen );
                  var w2y = Math.round( tipY + Math.sin( backAng - spread ) * headLen );
                  var midBaseX = Math.round( ( w1x + w2x ) * 0.5 );
                  var midBaseY = Math.round( ( w1y + w2y ) * 0.5 );

                  // Dark high-contrast outline underneath so arrow pops over dark sky or bright stars
                  g.pen = new Pen( 0xE6000000, 7 );
                  g.drawEllipse( asx - arad, asy - arad, asx + arad, asy + arad );
                  g.pen = new Pen( 0xE6000000, 10 );
                  g.drawLine( tailX, tailY, midBaseX, midBaseY );
                  g.pen = new Pen( 0xE6000000, 9 );
                  g.drawLine( tipX, tipY, w1x, w1y );
                  g.drawLine( tipX, tipY, w2x, w2y );
                  g.drawLine( w1x, w1y, w2x, w2y );

                  // Vibrant yellow ring + bold filled-style arrow (#FFEA00)
                  g.pen = new Pen( 0xFFFFEA00, 3 );
                  g.drawEllipse( asx - arad, asy - arad, asx + arad, asy + arad );
                  g.pen = new Pen( 0xFFFFEA00, 6 );
                  g.drawLine( tailX, tailY, midBaseX, midBaseY );
                  g.pen = new Pen( 0xFFFFEA00, 5 );
                  g.drawLine( tipX, tipY, w1x, w1y );
                  g.drawLine( tipX, tipY, w2x, w2y );
                  g.drawLine( w1x, w1y, w2x, w2y );
                  g.pen = new Pen( 0xFFFFEA00, 4 );
                  g.drawLine( tipX, tipY, Math.round( ( w1x + midBaseX ) * 0.5 ), Math.round( ( w1y + midBaseY ) * 0.5 ) );
                  g.drawLine( tipX, tipY, Math.round( ( w2x + midBaseX ) * 0.5 ), Math.round( ( w2y + midBaseY ) * 0.5 ) );
                  g.drawLine( tipX, tipY, midBaseX, midBaseY );
               }
            }
         }
      }
      finally
      {
         g.end();
      }
   };

   sPrev.add( rPreTop );
   sPrev.add( rStarFilterTop );
   sPrev.add( this.treeStars );
   sPrev.add( this.progressBarCtrl );
   sPrev.add( this.previewCtrl, 100 );
   gPrev.sizer = sPrev;

   var splitSizer = new HorizontalSizer();
   splitSizer.spacing = 8;
   splitSizer.add( leftContainer, 0 );
   splitSizer.add( gPrev, 100 );

   // === PROCESS INSTANCE SUPPORT ===
   this.exportarParametrosInstancia = function()
   {
      Parameters.clear();
      var c = self.obtenerObjetoConfig();
      Parameters.set( "spikeCountIdx", c.spikeCountIdx );
      Parameters.set( "spikeLength", c.spikeLength );
      Parameters.set( "spikeAngle", c.spikeAngle );
      Parameters.set( "spikeContrast", c.spikeContrast );
      Parameters.set( "spikeThickness", c.spikeThickness );
      Parameters.set( "spikeFalloff", c.spikeFalloff );
      Parameters.set( "haloIntensity", c.haloIntensity );
      Parameters.set( "dispersion", c.dispersion );
      Parameters.set( "maxStars", c.maxStars );
      Parameters.set( "sensitivitySigma", c.sensitivitySigma );
      Parameters.set( "minSeparation", c.minSeparation );
      Parameters.set( "imageState", c.imageState );
      Parameters.set( "autoStfPreview", c.autoStfPreview );
      Parameters.set( "matchStarColor", c.matchStarColor );
      Parameters.set( "customColor", c.customColor );
      Parameters.set( "outputMode", c.outputMode );
   };

   this.aplicarObjetoConfig = function( cfg, skipPreview )
   {
      if ( cfg == null ) return;
      self.syncingControls = true;
      if ( cfg.spikeCountIdx !== undefined )    { self.spikeCountIdx = cfg.spikeCountIdx; self.cbSpikes.currentItem = self.spikeCountIdx; }
      if ( cfg.spikeLength !== undefined )      { self.spikeLength = cfg.spikeLength; self.ncLen.setValue( self.spikeLength ); }
      if ( cfg.spikeAngle !== undefined )       { self.spikeAngle = cfg.spikeAngle; self.ncAng.setValue( self.spikeAngle ); }
      if ( cfg.spikeContrast !== undefined )    { self.spikeContrast = cfg.spikeContrast; self.ncCon.setValue( self.spikeContrast ); }
      if ( cfg.spikeThickness !== undefined )   { self.spikeThickness = cfg.spikeThickness; self.ncThk.setValue( self.spikeThickness ); }
      if ( cfg.spikeFalloff !== undefined )     { self.spikeFalloff = cfg.spikeFalloff; self.ncFal.setValue( self.spikeFalloff ); }
      if ( cfg.haloIntensity !== undefined )    { self.haloIntensity = cfg.haloIntensity; self.ncHalo.setValue( self.haloIntensity ); }
      if ( cfg.dispersion !== undefined )       { self.dispersion = cfg.dispersion; self.ncDisp.setValue( self.dispersion ); }
      if ( cfg.maxStars !== undefined )         { self.maxStars = cfg.maxStars; self.ncMaxStars.setValue( self.maxStars ); }
      if ( cfg.sensitivitySigma !== undefined ) { self.sensitivitySigma = cfg.sensitivitySigma; self.ncSigma.setValue( self.sensitivitySigma ); }
      if ( cfg.minSeparation !== undefined )    { self.minSeparation = cfg.minSeparation; self.ncMinSep.setValue( self.minSeparation ); }
      if ( cfg.imageState !== undefined )       { self.imageState = cfg.imageState; self.cbState.currentItem = self.imageState; self.cachedCleanPrevBmp = null; }
      if ( cfg.autoStfPreview !== undefined )   { self.autoStfPreview = !!cfg.autoStfPreview; self.cachedCleanPrevBmp = null; }
      if ( cfg.matchStarColor !== undefined )   { self.matchStarColor = !!cfg.matchStarColor; self.chkMatchColor.checked = self.matchStarColor; self.cbTintColor.enabled = !self.matchStarColor; }
      if ( cfg.customColor !== undefined )      { self.customColor = cfg.customColor; self.cbTintColor.currentColor = self.customColor; }
      if ( cfg.outputMode !== undefined )       { self.outputMode = cfg.outputMode; self.cbOut.currentItem = self.outputMode; }
      self.syncingControls = false;

      if ( Array.isArray( cfg.stars ) )
      {
         var baseOp = self.obtenerOpticaActual();
         var restored = new Array();
         for ( var i = 0; i < cfg.stars.length; ++i )
         {
            var it = cfg.stars[i];
            if ( !it ) continue;
            restored.push( {
               id: ( it.id !== undefined ) ? it.id : ( i + 1 ),
               x: it.x || 0,
               y: it.y || 0,
               radius: it.radius || 6.0,
               peak: it.peak || 0.8,
               flux: it.flux || 10.0,
               r: ( it.r !== undefined ) ? it.r : 1.0,
               g: ( it.g !== undefined ) ? it.g : 1.0,
               b: ( it.b !== undefined ) ? it.b : 1.0,
               relStrength: ( it.relStrength !== undefined ) ? it.relStrength : 0.75,
               selected: ( it.selected !== undefined ) ? !!it.selected : true,
               manual: !!it.manual,
               label: it.label || ( "Star #" + ( i + 1 ) ),
               groupId: ( it.groupId && it.groupId.length > 0 ) ? it.groupId : "Group 1",
               optics: cloneOpticsObj( it.optics, baseOp )
            } );
         }
         self.detectedStars = restored;
         self.userClearedStars = ( restored.length == 0 );
         if ( cfg.editTargetKey )
            self.editTargetKey = cfg.editTargetKey;
         self.poblarComboTarget();
         self.cargarOpticaDeTargetEnPanel();
         self.poblarArbolEstrellas();
      }
      else
      {
         var opNow = self.obtenerOpticaActual();
         for ( var j = 0; j < self.detectedStars.length; ++j )
            if ( isStarTargeted( self.detectedStars[j], self.editTargetKey ) )
               self.detectedStars[j].optics = cloneOpticsObj( opNow, null );
         self.poblarArbolEstrellas();
      }

      self.actualizarEstiloBotones();
      self.guardarAjustes( true );
      if ( !skipPreview )
         self.actualizarPreviewSpikes();
   };

   this.importarParametrosInstancia = function( skipPreview )
   {
      if ( !Parameters.has( "spikeCountIdx" ) )
         return;
      var cfg = {
         spikeCountIdx: Parameters.has( "spikeCountIdx" ) ? Parameters.getInteger( "spikeCountIdx" ) : self.spikeCountIdx,
         spikeLength: Parameters.has( "spikeLength" ) ? Parameters.getInteger( "spikeLength" ) : self.spikeLength,
         spikeAngle: Parameters.has( "spikeAngle" ) ? Parameters.getInteger( "spikeAngle" ) : self.spikeAngle,
         spikeContrast: Parameters.has( "spikeContrast" ) ? Parameters.getInteger( "spikeContrast" ) : self.spikeContrast,
         spikeThickness: Parameters.has( "spikeThickness" ) ? Parameters.getReal( "spikeThickness" ) : self.spikeThickness,
         spikeFalloff: Parameters.has( "spikeFalloff" ) ? Parameters.getInteger( "spikeFalloff" ) : self.spikeFalloff,
         haloIntensity: Parameters.has( "haloIntensity" ) ? Parameters.getInteger( "haloIntensity" ) : self.haloIntensity,
         dispersion: Parameters.has( "dispersion" ) ? Parameters.getInteger( "dispersion" ) : self.dispersion,
         maxStars: Parameters.has( "maxStars" ) ? Parameters.getInteger( "maxStars" ) : self.maxStars,
         sensitivitySigma: Parameters.has( "sensitivitySigma" ) ? Parameters.getReal( "sensitivitySigma" ) : self.sensitivitySigma,
         minSeparation: Parameters.has( "minSeparation" ) ? Parameters.getInteger( "minSeparation" ) : self.minSeparation,
         imageState: Parameters.has( "imageState" ) ? Parameters.getInteger( "imageState" ) : self.imageState,
         autoStfPreview: Parameters.has( "autoStfPreview" ) ? Parameters.getBoolean( "autoStfPreview" ) : self.autoStfPreview,
         matchStarColor: Parameters.has( "matchStarColor" ) ? Parameters.getBoolean( "matchStarColor" ) : self.matchStarColor,
         customColor: Parameters.has( "customColor" )
            ? ( typeof Parameters.getUInt === "function" ? Parameters.getUInt( "customColor" ) : ( Parameters.getInteger( "customColor" ) >>> 0 ) )
            : self.customColor,
         outputMode: Parameters.has( "outputMode" ) ? Parameters.getInteger( "outputMode" ) : self.outputMode
      };
      self.aplicarObjetoConfig( cfg, skipPreview );
   };

   this.resetearParametros = function()
   {
      self.editTargetKey = "ALL";
      self.aplicarObjetoConfig( {
         spikeCountIdx: 1,
         spikeLength: 100,
         spikeAngle: 45,
         spikeContrast: 100,
         spikeThickness: 1.8,
         spikeFalloff: 55,
         haloIntensity: 35,
         dispersion: 30,
         maxStars: 20,
         sensitivitySigma: 6.0,
         minSeparation: 20,
         imageState: 0,
         autoStfPreview: true,
         matchStarColor: true,
         customColor: 0xFFDCE8FF,
         outputMode: 0
      }, true );
      self.reconstruirFondoPreview();
      self.ejecutarDeteccion( false );
   };

   // === BOTTOM ACTION BAR (Exact FramedSignatureGeneratorPro layout) ===
   this.newInstanceButton = new ToolButton( this );
   this.newInstanceButton.icon = this.scaledResource( ":/process-interface/new-instance.png" );
   this.newInstanceButton.setScaledFixedSize( 22, 22 );
   this.newInstanceButton.toolTip = "Drag this triangle to the PixInsight workspace to save a process instance.";
   this.newInstanceButton.onMousePress = function()
   {
      self.guardarAjustes( true );
      self.exportarParametrosInstancia();
      this.hasFocus = true;
      this.pushed = false;
      self.newInstance();
   };

   var bReset = makePaddedBtn( this, "Reset", ":/icons/reload.png" );
   bReset.onClick = function() { self.dialogReady = true; self.resetearParametros(); };

   var bSavePreset = makePaddedBtn( this, "Save Preset..." );
   bSavePreset.onClick = function()
   {
      var sfd = new SaveFileDialog();
      sfd.caption = "Save NewtonianDiffractionSpikes preset";
      sfd.filters = [ [ "JSON Presets", "*.json" ] ];
      sfd.initialPath = "NewtonianDiffractionSpikes_Preset.json";
      if ( sfd.execute() )
      {
         try
         {
            File.writeTextFile( getDialogFilePath( sfd ), JSON.stringify( self.obtenerObjetoConfig(), null, 3 ) );
            self.guardarAjustes( true );
         }
         catch ( e )
         {
            ( new MessageBox( "Error saving preset: " + e.message, "Error", SI_ERROR, SB_OK ) ).execute();
         }
      }
   };

   var bLoadPreset = makePaddedBtn( this, "Load Preset..." );
   bLoadPreset.onClick = function()
   {
      self.dialogReady = true;
      var ofd = new OpenFileDialog();
      ofd.caption = "Load NewtonianDiffractionSpikes preset";
      ofd.filters = [ [ "JSON Presets", "*.json" ] ];
      if ( ofd.execute() )
      {
         try
         {
            var rawPreset = File.readTextFile( getDialogFilePath( ofd ) );
            if ( rawPreset && typeof rawPreset !== "string" && typeof rawPreset.utf8ToString === "function" )
               rawPreset = rawPreset.utf8ToString();
            self.aplicarObjetoConfig( JSON.parse( rawPreset ) );
         }
         catch ( e )
         {
            ( new MessageBox( "Error loading preset: " + e.message, "Error", SI_ERROR, SB_OK ) ).execute();
         }
      }
   };

   var bOk = makePaddedBtn( this, "Apply Spikes", ":/icons/ok.png" );
   bOk.onClick = function()
   {
      self.detenerFlechaEstrella();
      self.guardarAjustes( true );
      self.ok();
   };

   var bCa = makePaddedBtn( this, "Cancel", ":/icons/cancel.png" );
   bCa.onClick = function()
   {
      self.detenerFlechaEstrella();
      self.guardarAjustes( true );
      self.cancel();
   };

   var sBtn = new HorizontalSizer();
   sBtn.spacing = 5;
   sBtn.add( this.newInstanceButton );
   sBtn.add( bReset );
   sBtn.addSpacing( 3 );
   sBtn.add( bSavePreset );
   sBtn.add( bLoadPreset );
   sBtn.addStretch();
   sBtn.add( bOk );
   sBtn.add( bCa );

   var mainS = new VerticalSizer();
   mainS.margin = 6;
   mainS.spacing = 5;
   mainS.add( splitSizer, 100 );
   mainS.add( sBtn );
   this.sizer = mainS;
   this.windowTitle = SCRIPT_TITULO + " " + SCRIPT_VERSION;

   this.actualizarEstiloBotones();
   if ( !this.isHeadless )
      this.adjustToContents();

   if ( Parameters.has( "spikeCountIdx" ) )
      this.importarParametrosInstancia( this.isHeadless );

   if ( !this.isHeadless )
      this.prepararVista();
   else
      this.ejecutarDeteccion( false );
   }
}

function ejecutarNDS( dlg )
{
   var v = dlg.targetView;
   if ( v == null || v.isNull )
      return;
   var cfg = dlg.obtenerObjetoConfig();
   if ( dlg.isHeadless && ( dlg.detectedStars == null || dlg.detectedStars.length == 0 ) )
      dlg.ejecutarDeteccion( false );

   var targetView = v;
   if ( cfg.outputMode == 1 )
   {
      var src = v.image;
      var newWin = new ImageWindow(
         src.width, src.height,
         src.numberOfChannels,
         src.bitsPerSample,
         src.isReal,
         src.isColor,
         v.id + "_NDS"
      );
      newWin.mainView.beginProcess();
      try
      {
         newWin.mainView.image.assign( src );
      }
      finally
      {
         newWin.mainView.endProcess();
      }
      newWin.show();
      targetView = newWin.mainView;
   }

   var applied = 0;
   targetView.beginProcess();
   try
   {
      applied = applySpikesToImage( targetView.image, dlg.detectedStars, cfg, function( p, m ) {
         logWrite( "\rNewtonianDiffractionSpikes: " + m + " (" + p + "%)" );
         pumpEvents();
      } );
   }
   finally
   {
      targetView.endProcess();
   }
   logWriteln( "" );
   logNoteln( "NewtonianDiffractionSpikes.js: Applied diffraction spikes to " + applied + " stars in " + targetView.id + "." );
}

function main()
{
   if ( ImageWindow.windows.length == 0 )
   {
      ( new MessageBox( "Please open at least one image before running NewtonianDiffractionSpikes.js.", "Error", SI_ERROR, SB_OK ) ).execute();
      return;
   }
   if ( Parameters.isViewTarget )
   {
      var dlgInst = new NdsDialog( Parameters.targetView, true );
      ejecutarNDS( dlgInst );
      return;
   }
   var dlg = new NdsDialog( null, false );
   var executed = dlg.execute();
   dlg.detenerFlechaEstrella();
   if ( executed )
      ejecutarNDS( dlg );
}
main();

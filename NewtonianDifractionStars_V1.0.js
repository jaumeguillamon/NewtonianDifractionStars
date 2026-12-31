#feature-id    Utilities > Newtonian Diffraction Spikes
#feature-info  Simulates realistic Newtonian telescope diffraction spikes on the brightest stars with interactive star selection, stretched/unstretched image support, continuous zoom, presets, and instance support.
#include <pjsr/Sizer.jsh>
#include <pjsr/FrameStyle.jsh>
#include <pjsr/TextAlign.jsh>
#include <pjsr/StdButton.jsh>
#include <pjsr/StdIcon.jsh>
#include <pjsr/Color.jsh>
#include <pjsr/ColorComboBox.jsh>
#include <pjsr/FontFamily.jsh>
#include <pjsr/DataType.jsh>
#include <pjsr/NumericControl.jsh>

var SCRIPT_TITULO  = "Newtonian Diffraction Spikes (NDS)";
var SCRIPT_VERSION = "v1.0";
var SCRIPT_AUTOR   = "This script was developed by <b>Jaume Guillam\u00F3n.</b>";
var SCRIPT_INFO_1  = "Physically inspired Newtonian telescope diffraction spike simulation for the brightest stars in stretched or unstretched (linear) images.";
var SCRIPT_INFO_11 = "<b>Workflow:</b> Detect the brightest stars (~20 by default), tune spike optics, and click stars in the preview to toggle them on/off.";
var SCRIPT_INFO_2  = "<b>Mouse:</b> Left-Click a star to toggle | Right-Click (or Shift+Click) to add a star manually | Wheel: Zoom | Drag: Pan.";
var SCRIPT_INFO_3  = "Supports both <b>Stretched (Non-Linear)</b> and <b>Unstretched (Linear)</b> data with automatic STF preview.";

var PREF = "NewtonianDiffractionSpikesV11/";

function rStr( k, d )
{
   var v = Settings.read( PREF + k, DataType_String );
   return Settings.lastReadOK ? v : d;
}
function rInt( k, d )
{
   var v = Settings.read( PREF + k, DataType_Int32 );
   return Settings.lastReadOK ? v : d;
}
function rDbl( k, d )
{
   var v = Settings.read( PREF + k, DataType_Double );
   return Settings.lastReadOK ? v : d;
}
function rBol( k, d )
{
   var v = Settings.read( PREF + k, DataType_Boolean );
   return Settings.lastReadOK ? v : d;
}
function rU32( k, d )
{
   var v = Settings.read( PREF + k, DataType_UInt32 );
   return Settings.lastReadOK ? v : d;
}

function getDialogFilePath( dlg )
{
   if ( dlg.filePath !== undefined && dlg.filePath != null && dlg.filePath.length > 0 )
      return dlg.filePath;
   return dlg.fileName;
}

var UI_FONT_PT   = 8;
var BTN_PAD_CSS  = "QPushButton { font-size: 8pt; padding: 3px 8px; }";
var BTN_ZOOM_CSS = "QPushButton { font-size: 8pt; padding: 3px 6px; }";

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
   l.textAlignment = ( alignRight ? TextAlign_Right : TextAlign_Left ) | TextAlign_VertCenter;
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
   var txt = cb.itemText( cb.currentItem );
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
   for ( var c = 0; c < ch; ++c )
   {
      var med = img.median( new Rect, c, c );
      var mad = img.MAD( med, new Rect, c, c );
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
         bmp.setPixel( px, py, Color.rgbaColor( Math.round( r * 255 ), Math.round( g * 255 ), Math.round( b * 255 ), 255 ) );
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

function detectBrightestStars( img, maxStars, sensitivitySigma, minSepPx, progressCb, randomPick )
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
      kept[j].relStrength = 0.35 + 0.65 * ( kept[j].metric / maxMetric );
      kept[j].label = "Star #" + ( j + 1 ) + " (" + Math.round( kept[j].x ) + ", " + Math.round( kept[j].y ) + ") R=" + kept[j].radius.toFixed( 1 ) + "px";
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

function renderSpikesOnPreviewBitmap( baseBmp, previewScale, stars, cfg )
{
   var pw = baseBmp.width;
   var ph = baseBmp.height;
   var out = new Bitmap( pw, ph );
   // Copy clean preview background first
   var gCopy = new VectorGraphics( out );
   gCopy.drawBitmap( 0, 0, baseBmp );
   gCopy.end();

   var numSpikes = cfg.spikeCount;
   var baseLenPx = Math.max( pw, ph ) * 0.095 * ( cfg.spikeLength / 100.0 );
   var falloffExp = 1.1 + ( cfg.spikeFalloff / 100.0 ) * 3.0;
   var contrastScale = cfg.spikeContrast / 100.0;
   var haloW = ( cfg.haloIntensity / 100.0 ) * 0.36;
   var dispAmount = cfg.dispersion / 100.0;
   var customR = Color.red( cfg.customColor ) / 255.0;
   var customG = Color.green( cfg.customColor ) / 255.0;
   var customB = Color.blue( cfg.customColor ) / 255.0;
   var thickScaled = Math.max( 0.65, cfg.spikeThickness * Math.max( 0.5, previewScale ) );

   for ( var si = 0; si < stars.length; ++si )
   {
      var st = stars[si];
      if ( !st.selected )
         continue;

      var sx = st.x * previewScale;
      var sy = st.y * previewScale;
      var rayLen = baseLenPx * ( st.relStrength !== undefined ? st.relStrength : 0.75 );
      if ( rayLen < 3.0 )
         continue;

      var sr = cfg.matchStarColor ? st.r : customR;
      var sg = cfg.matchStarColor ? st.g : customG;
      var sb = cfg.matchStarColor ? st.b : customB;
      var halfBand = Math.ceil( thickScaled * 4.5 ) + 2;

      for ( var k = 0; k < numSpikes; ++k )
      {
         var ang = ( cfg.spikeAngle + k * ( 360.0 / numSpikes ) ) * Math.PI / 180.0;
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
               var oR = Color.red( origPx ) / 255.0;
               var oG = Color.green( origPx ) / 255.0;
               var oB = Color.blue( origPx ) / 255.0;

               // Screen blend for photographic highlight preservation
               var nR = 1.0 - ( 1.0 - oR ) * ( 1.0 - addR );
               var nG = 1.0 - ( 1.0 - oG ) * ( 1.0 - addG );
               var nB = 1.0 - ( 1.0 - oB ) * ( 1.0 - addB );

               out.setPixel( px, py, Color.rgbaColor(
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
   var numSpikes = cfg.spikeCount;
   var baseLenPx = Math.max( iw, ih ) * 0.095 * ( cfg.spikeLength / 100.0 );
   var falloffExp = 1.1 + ( cfg.spikeFalloff / 100.0 ) * 3.0;
   var contrastScale = cfg.spikeContrast / 100.0;
   var haloW = ( cfg.haloIntensity / 100.0 ) * 0.36;
   var dispAmount = cfg.dispersion / 100.0;
   var customR = Color.red( cfg.customColor ) / 255.0;
   var customG = Color.green( cfg.customColor ) / 255.0;
   var customB = Color.blue( cfg.customColor ) / 255.0;
   var thickPx = Math.max( 0.5, cfg.spikeThickness );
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
      var sx = st.x;
      var sy = st.y;
      var rayLen = baseLenPx * ( st.relStrength !== undefined ? st.relStrength : 0.75 );
      if ( rayLen < 3.0 )
         continue;

      var sr = cfg.matchStarColor ? st.r : customR;
      var sg = cfg.matchStarColor ? st.g : customG;
      var sb = cfg.matchStarColor ? st.b : customB;
      var halfBand = Math.ceil( thickPx * 4.5 ) + 2;
      var starLinearAmp = isLinear ? Math.max( linearGainRef, st.peak * 0.55 ) : 1.0;

      for ( var k = 0; k < numSpikes; ++k )
      {
         var ang = ( cfg.spikeAngle + k * ( 360.0 / numSpikes ) ) * Math.PI / 180.0;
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

function NdsDialog( initialTargetView, headless )
{
   this.__base__ = Dialog;
   this.__base__();
   aplicarFuenteUI( this, UI_FONT_PT, false, false );
   var self = this;
   this.isHeadless = !!headless;

   this.targetView = new View;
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
   this.detectedStars       = new Array();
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
   this.lastNodeUpdatedIdx  = -1;
   this.loadProgressPct     = 0;
   this.loadProgressMsg     = "";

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
         showMarkers: self.showMarkers
      };
   };

   this.guardarAjustes = function()
   {
      var c = self.obtenerObjetoConfig();
      Settings.write( PREF + "spikeCountIdx", DataType_Int32, c.spikeCountIdx );
      Settings.write( PREF + "spikeLength", DataType_Int32, c.spikeLength );
      Settings.write( PREF + "spikeAngle", DataType_Int32, c.spikeAngle );
      Settings.write( PREF + "spikeContrast", DataType_Int32, c.spikeContrast );
      Settings.write( PREF + "spikeThickness", DataType_Double, c.spikeThickness );
      Settings.write( PREF + "spikeFalloff", DataType_Int32, c.spikeFalloff );
      Settings.write( PREF + "haloIntensity", DataType_Int32, c.haloIntensity );
      Settings.write( PREF + "dispersion", DataType_Int32, c.dispersion );
      Settings.write( PREF + "maxStars", DataType_Int32, c.maxStars );
      Settings.write( PREF + "sensitivitySigma", DataType_Double, c.sensitivitySigma );
      Settings.write( PREF + "minSeparation", DataType_Int32, c.minSeparation );
      Settings.write( PREF + "imageState", DataType_Int32, c.imageState );
      Settings.write( PREF + "autoStfPreview", DataType_Boolean, c.autoStfPreview );
      Settings.write( PREF + "matchStarColor", DataType_Boolean, c.matchStarColor );
      Settings.write( PREF + "customColor", DataType_UInt32, c.customColor );
      Settings.write( PREF + "outputMode", DataType_Int32, c.outputMode );
      Settings.write( PREF + "showMarkers", DataType_Boolean, c.showMarkers );
      Settings.write( PREF + "starListCollapsed", DataType_Boolean, !!self.starListCollapsed );
   };

   this.setLoadingProgress = function( pct, msg )
   {
      if ( self.isHeadless || self.progressBarCtrl == null )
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
      processEvents();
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
      var stTxt = ( self.imageState == 1 ) ? "Linear" : "Stretched";
      var befTxt = self.showBefore ? " | [BEFORE]" : "";
      self.lblInfoPrev.text = "Zoom: " + zPct + "% | Stars: " + sel + "/" + tot + " | " + stTxt + befTxt;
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

   this.poblarArbolEstrellas = function()
   {
      if ( self.treeStars == null )
         return;
      self.updatingTreeStars = true;
      self.treeStars.clear();
      for ( var i = 0; i < self.detectedStars.length; ++i )
      {
         var st = self.detectedStars[i];
         var node = new TreeBoxNode( self.treeStars );
         node.checkable = true;
         node.checked = !!st.selected;
         node.starIndex = i;
         var tag = st.manual ? "[Manual] " : "[Auto] ";
         node.setText( 0, tag + st.label );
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
      if ( self.previewCtrl != null )
         self.previewCtrl.repaint();
   };

   this.ejecutarDeteccion = function( randomPick )
   {
      if ( self.targetView == null || self.targetView.isNull )
         return;
      var img = self.targetView.image;
      self.setLoadingProgress( 5, randomPick ? "Rescanning random stars..." : "Detecting brightest stars..." );
      var det = detectBrightestStars( img, Math.round( self.maxStars ), self.sensitivitySigma, Math.round( self.minSeparation ), function( p, m ) {
         self.setLoadingProgress( p, m );
      }, !!randomPick );
      self.detectedStars = det.stars;
      self.bgMed = det.bgMed;
      self.bgSigma = det.bgSigma;
      self.poblarArbolEstrellas();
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
      self.ejecutarDeteccion();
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

   // === HEADER TABLE (Exact FramedSignatureGeneratorPro Look & Colors) ===
   var headerFrame = new Frame( this );
   headerFrame.frameStyle = FrameStyle_Flat;
   var headerSizer = new VerticalSizer;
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
               SCRIPT_AUTOR +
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
      self.targetView = v;
      self.prepararVista();
   };

   var rowView = new HorizontalSizer;
   rowView.spacing = 6;
   rowView.add( lbl( this, "Target View:", false ) );
   rowView.add( this.viewList, 100 );

   // Measure uniform left label column width
   var probe = new Label( this );
   aplicarFuenteUI( probe, UI_FONT_PT, false, false );
   var labelTexts = new Array(
      "Max Bright Stars:", "Sensitivity (Sigma):", "Min Separation (px):",
      "Spike Count:", "Spike Length (%):", "Rotation Angle (deg):",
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
      nc.label.textAlignment = TextAlign_Left | TextAlign_VertCenter;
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
   var sDet = new VerticalSizer;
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
      self.imageState = idx;
      if ( idx == 1 )
         self.autoStfPreview = true;
      self.guardarAjustes();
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
      self.autoStfPreview = !self.autoStfPreview;
      self.guardarAjustes();
      self.actualizarEstiloBotones();
      self.reconstruirFondoPreview();
      self.actualizarPreviewSpikes();
   };

   var rState = new HorizontalSizer;
   rState.spacing = 6;
   rState.add( lState );
   rState.add( this.cbState, 100 );
   rState.add( this.btnAutoStf );

   this.ncMaxStars = makeNumCtrl( this, "Max Bright Stars:", 1, 100, 0, this.maxStars, function( v ) { self.maxStars = Math.round( v ); self.guardarAjustes(); } );
   this.ncSigma    = makeNumCtrl( this, "Sensitivity (Sigma):", 2.5, 25.0, 1, this.sensitivitySigma, function( v ) { self.sensitivitySigma = v; self.guardarAjustes(); } );
   this.ncMinSep   = makeNumCtrl( this, "Min Separation (px):", 6, 120, 0, this.minSeparation, function( v ) { self.minSeparation = Math.round( v ); self.guardarAjustes(); } );

   var btnDetect = makePaddedBtn( this, "Detect Stars", ":/icons/find.png" );
   btnDetect.styleSheet = "QPushButton { font-size: 8pt; padding: 3px 10px; background-color: #1F5E78; color: #FFFFFF; font-weight: bold; }";
   btnDetect.onClick = function() { self.guardarAjustes(); self.ejecutarDeteccion( false ); };

   var btnRandom = makePaddedBtn( this, "Random Rescan", ":/icons/reload.png" );
   btnRandom.toolTip = "Rescan and pick a random subset of detected bright stars in the image.";
   btnRandom.styleSheet = "QPushButton { font-size: 8pt; padding: 3px 10px; background-color: #7A5B14; color: #FFFFFF; font-weight: bold; }";
   btnRandom.onClick = function() { self.guardarAjustes(); self.ejecutarDeteccion( true ); };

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

   var rDetBtns = new HorizontalSizer;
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

   // === GROUP 2: NEWTONIAN DIFFRACTION OPTICS ===
   var gOpt = new GroupBox( this );
   aplicarFuenteUI( gOpt, UI_FONT_PT, false, false );
   gOpt.title = "Newtonian Diffraction Spike Optics";
   var sOpt = new VerticalSizer;
   sOpt.margin = 6;
   sOpt.spacing = 4;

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
      self.spikeCountIdx = idx;
      self.guardarAjustes();
      self.actualizarPreviewSpikes();
   };
   var rCount = new HorizontalSizer;
   rCount.spacing = 6;
   rCount.add( lCount );
   rCount.add( this.cbSpikes, 100 );

   this.ncLen  = makeNumCtrl( this, "Spike Length (%):",       10, 300, 0, this.spikeLength,    function( v ) { self.spikeLength = v; self.guardarAjustes(); self.actualizarPreviewSpikes(); } );
   this.ncAng  = makeNumCtrl( this, "Rotation Angle (deg):",    0, 180, 0, this.spikeAngle,     function( v ) { self.spikeAngle = v; self.guardarAjustes(); self.actualizarPreviewSpikes(); } );
   this.ncCon  = makeNumCtrl( this, "Contrast / Intensity (%):", 10, 200, 0, this.spikeContrast, function( v ) { self.spikeContrast = v; self.guardarAjustes(); self.actualizarPreviewSpikes(); } );
   this.ncThk  = makeNumCtrl( this, "Spike Thickness (px):",  0.5, 6.0, 1, this.spikeThickness, function( v ) { self.spikeThickness = v; self.guardarAjustes(); self.actualizarPreviewSpikes(); } );
   this.ncFal  = makeNumCtrl( this, "Axial Falloff (%):",      10, 100, 0, this.spikeFalloff,   function( v ) { self.spikeFalloff = v; self.guardarAjustes(); self.actualizarPreviewSpikes(); } );
   this.ncHalo = makeNumCtrl( this, "Halo / Glow (%):",         0, 100, 0, this.haloIntensity,  function( v ) { self.haloIntensity = v; self.guardarAjustes(); self.actualizarPreviewSpikes(); } );
   this.ncDisp = makeNumCtrl( this, "Rainbow Dispersion (%):",  0, 100, 0, this.dispersion,     function( v ) { self.dispersion = v; self.guardarAjustes(); self.actualizarPreviewSpikes(); } );

   this.chkMatchColor = new CheckBox( this );
   aplicarFuenteUI( this.chkMatchColor, UI_FONT_PT, false, false );
   this.chkMatchColor.text = "Match Each Star Color";
   this.chkMatchColor.checked = this.matchStarColor;
   this.chkMatchColor.onCheck = function( c )
   {
      self.matchStarColor = c;
      self.cbTintColor.enabled = !c;
      self.guardarAjustes();
      self.actualizarPreviewSpikes();
   };

   this.cbTintColor = new ColorComboBox( this );
   aplicarFuenteUI( this.cbTintColor, UI_FONT_PT, false, false );
   this.cbTintColor.setCurrentColor( this.customColor );
   this.cbTintColor.setFixedWidth( calcColorComboWidth( this.cbTintColor, 96 ) );
   this.cbTintColor.enabled = !this.matchStarColor;
   this.cbTintColor.onColorSelected = function( c )
   {
      self.customColor = c;
      self.cbTintColor.setFixedWidth( calcColorComboWidth( self.cbTintColor, 96 ) );
      self.guardarAjustes();
      self.actualizarPreviewSpikes();
   };

   var rColor = new HorizontalSizer;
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
   this.cbOut.onItemSelected = function( idx ) { self.outputMode = idx; self.guardarAjustes(); };

   var rOut = new HorizontalSizer;
   rOut.spacing = 6;
   rOut.add( lOut );
   rOut.add( this.cbOut, 100 );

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
   var leftPanel = new VerticalSizer;
   leftPanel.spacing = 5;
   leftPanel.add( headerFrame );
   leftPanel.add( rowView );
   leftPanel.add( gDet );
   leftPanel.add( gOpt );
   leftPanel.addStretch();
   leftContainer.sizer = leftPanel;

   // === RIGHT PANEL: INTERACTIVE PREVIEW & STAR CHECKLIST ===
   var gPrev = new GroupBox( this );
   aplicarFuenteUI( gPrev, UI_FONT_PT, false, false );
   gPrev.title = "Preview (Left-Click Star: Toggle | Right-Click / Shift+Click: Add Star | Wheel: Zoom | Drag: Pan)";
   var sPrev = new VerticalSizer;
   sPrev.margin = 6;
   sPrev.spacing = 5;

   var rPreTop = new HorizontalSizer;
   rPreTop.spacing = 4;
   this.lblInfoPrev = lbl( this, "", false );

   this.btnBefore = new PushButton( this );
   this.btnBefore.text = "Before / After";
   this.btnBefore.setMinWidth( 96 );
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
   bZFit.setMinWidth( 42 );
   bZFit.onClick = function() { self.fitZoom = true; self.previewCtrl.repaint(); };

   var bZ100 = new PushButton( this );
   bZ100.text = "1:1";
   aplicarFuentePequenaBoton( bZ100, false );
   bZ100.styleSheet = BTN_ZOOM_CSS;
   bZ100.setMinWidth( 42 );
   bZ100.onClick = function() { self.ajustarZoom( 1.0 ); };

   rPreTop.add( this.lblInfoPrev );
   rPreTop.addStretch();
   rPreTop.add( this.btnBefore );
   rPreTop.add( bZIn );
   rPreTop.add( bZOut );
   rPreTop.add( bZFit );
   rPreTop.add( bZ100 );

   // Collapsible Star Checklist (matching FramedSignatureGeneratorPro treeObjects)
   var rStarFilterTop = new HorizontalSizer;
   rStarFilterTop.spacing = 5;
   var lblStarHint = lbl( this, "Detected Stars (Click row or star in preview):", false );
   aplicarFuenteUI( lblStarHint, UI_FONT_PT, true, false );

   this.btnToggleList = new PushButton( this );
   this.btnToggleList.text = this.starListCollapsed ? "Show List" : "Hide List";
   aplicarFuentePequenaBoton( this.btnToggleList, false );
   this.btnToggleList.styleSheet = BTN_ZOOM_CSS;
   this.btnToggleList.setMinWidth( 72 );
   this.btnToggleList.onClick = function()
   {
      self.starListCollapsed = !self.starListCollapsed;
      self.treeStars.visible = !self.starListCollapsed;
      self.btnToggleList.text = self.starListCollapsed ? "Show List" : "Hide List";
      self.guardarAjustes();
      self.previewCtrl.repaint();
   };

   var btnSelAll = new PushButton( this );
   btnSelAll.text = "Select All";
   aplicarFuentePequenaBoton( btnSelAll, false );
   btnSelAll.styleSheet = BTN_ZOOM_CSS;
   btnSelAll.setMinWidth( 72 );
   btnSelAll.onClick = function()
   {
      self.updatingTreeStars = true;
      for ( var i = 0; i < self.detectedStars.length; ++i )
         self.detectedStars[i].selected = true;
      for ( var n = 0; n < self.treeStars.numberOfChildren; ++n )
         self.treeStars.child( n ).checked = true;
      self.updatingTreeStars = false;
      self.actualizarPreviewSpikes();
   };

   var btnDeselAll = new PushButton( this );
   btnDeselAll.text = "Deselect All";
   aplicarFuentePequenaBoton( btnDeselAll, false );
   btnDeselAll.styleSheet = BTN_ZOOM_CSS;
   btnDeselAll.setMinWidth( 84 );
   btnDeselAll.onClick = function()
   {
      self.updatingTreeStars = true;
      for ( var i = 0; i < self.detectedStars.length; ++i )
         self.detectedStars[i].selected = false;
      for ( var n = 0; n < self.treeStars.numberOfChildren; ++n )
         self.treeStars.child( n ).checked = false;
      self.updatingTreeStars = false;
      self.actualizarPreviewSpikes();
   };

   rStarFilterTop.add( lblStarHint );
   rStarFilterTop.add( this.btnToggleList );
   rStarFilterTop.addStretch();
   rStarFilterTop.add( btnSelAll );
   rStarFilterTop.add( btnDeselAll );

   this.treeStars = new TreeBox( this );
   aplicarFuenteUI( this.treeStars, UI_FONT_PT, false, false );
   this.treeStars.headerVisible = false;
   this.treeStars.rootDecoration = false;
   this.treeStars.setFixedHeight( 96 );
   this.treeStars.visible = !this.starListCollapsed;
   this.treeStars.onNodeUpdated = function( node, col )
   {
      if ( self.updatingTreeStars || node == null )
         return;
      var idx = node.starIndex;
      if ( idx !== undefined && idx >= 0 && idx < self.detectedStars.length )
      {
         self.lastNodeUpdatedIdx = idx;
         if ( self.detectedStars[idx].selected !== node.checked )
         {
            self.detectedStars[idx].selected = node.checked;
            self.actualizarPreviewSpikes();
         }
         self.lastNodeUpdatedTime = Date.now();
      }
   };
   this.treeStars.onNodeClicked = function( node, col )
   {
      if ( self.updatingTreeStars || node == null )
         return;
      var idx = node.starIndex;
      if ( idx === undefined || idx < 0 || idx >= self.detectedStars.length )
         return;
      if ( self.lastNodeUpdatedIdx === idx && ( Date.now() - self.lastNodeUpdatedTime ) < 150 )
      {
         self.lastNodeUpdatedIdx = -1;
         return;
      }
      self.lastNodeUpdatedIdx = -1;
      self.updatingTreeStars = true;
      node.checked = !node.checked;
      self.updatingTreeStars = false;
      self.detectedStars[idx].selected = node.checked;
      self.actualizarPreviewSpikes();
   };

   // Progress Bar (Exact FramedSignatureGeneratorPro style)
   this.progressBarCtrl = new Control( this );
   this.progressBarCtrl.setFixedHeight( 18 );
   this.progressBarCtrl.visible = false;
   this.progressBarCtrl.onPaint = function()
   {
      var g = new VectorGraphics( this );
      var w = this.width, h = this.height;
      g.fillRect( 0, 0, w, h, new Brush( 0xFF222222 ) );
      g.pen = new Pen( 0xFF4A4A4A );
      g.drawRect( 0, 0, w - 1, h - 1 );
      var fillW = Math.round( ( w - 2 ) * ( self.loadProgressPct / 100.0 ) );
      if ( fillW > 0 )
         g.fillRect( 1, 1, Math.min( w - 1, 1 + fillW ), h - 1, new Brush( 0xFF1F6E8C ) );
      g.font = crearFuente( resolverFamiliaUI( self ), UI_FONT_PT, false, false );
      g.pen = new Pen( 0xFFFFFFFF );
      var txt = self.loadProgressMsg + " (" + self.loadProgressPct + "%)";
      g.drawText( 10, Math.round( ( h + g.font.ascent ) / 2 ) - 1, txt );
      g.end();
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

      // Right-click (button == 2) or Shift+Left-Click adds a manual star at cursor
      var isShift = ( modifiers !== undefined && ( modifiers & 1 ) != 0 );
      if ( button == 2 || ( button == 1 && isShift ) )
      {
         var prevX = ( x - self.panX ) / self.zoomFactor;
         var prevY = ( y - self.panY ) / self.zoomFactor;
         var imgX = prevX / self.previewScale;
         var imgY = prevY / self.previewScale;
         var img = self.targetView.image;
         if ( imgX >= 2 && imgX < img.width - 2 && imgY >= 2 && imgY < img.height - 2 )
         {
            var newSt = measureStarAt( img, imgX, imgY, self.bgMed, self.bgSigma );
            newSt.manual = true;
            newSt.relStrength = 0.72;
            newSt.label = "Star #" + ( self.detectedStars.length + 1 ) + " (" + Math.round( newSt.x ) + ", " + Math.round( newSt.y ) + ") R=" + newSt.radius.toFixed( 1 ) + "px";
            self.detectedStars.push( newSt );
            self.poblarArbolEstrellas();
            self.actualizarPreviewSpikes();
         }
         return;
      }

      if ( button == 1 )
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

      // Toggle nearest star within 18 screen pixels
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
         self.detectedStars[bestIdx].selected = !self.detectedStars[bestIdx].selected;
         if ( self.treeStars != null && bestIdx < self.treeStars.numberOfChildren )
         {
            self.updatingTreeStars = true;
            self.treeStars.child( bestIdx ).checked = self.detectedStars[bestIdx].selected;
            self.updatingTreeStars = false;
         }
         self.actualizarPreviewSpikes();
      }
   };

   this.previewCtrl.onPaint = function()
   {
      var g = new VectorGraphics( this );
      var w = this.width, h = this.height;
      g.fillRect( 0, 0, w, h, new Brush( 0xFF141414 ) );
      var bmpToShow = self.showBefore ? self.cachedCleanPrevBmp : ( self.cachedSpikesPrevBmp != null ? self.cachedSpikesPrevBmp : self.cachedCleanPrevBmp );
      if ( bmpToShow != null )
      {
         var vw = bmpToShow.width, vh = bmpToShow.height;
         if ( self.fitZoom )
         {
            self.zoomFactor = Math.min( ( w - 8 ) / vw, ( h - 8 ) / vh );
            self.panX = Math.round( ( w - vw * self.zoomFactor ) / 2 );
            self.panY = Math.round( ( h - vh * self.zoomFactor ) / 2 );
            self.actualizarInfoBar();
         }
         var dw = Math.round( vw * self.zoomFactor );
         var dh = Math.round( vh * self.zoomFactor );
         g.drawScaledBitmap( self.panX, self.panY, self.panX + dw, self.panY + dh, bmpToShow );

         if ( self.showMarkers )
         {
            g.antialiasing = true;
            for ( var i = 0; i < self.detectedStars.length; ++i )
            {
               var st = self.detectedStars[i];
               var sx = self.panX + ( st.x * self.previewScale ) * self.zoomFactor;
               var sy = self.panY + ( st.y * self.previewScale ) * self.zoomFactor;
               var rad = Math.max( 7, Math.min( 22, st.radius * self.previewScale * self.zoomFactor + 5 ) );
               if ( st.selected )
               {
                  g.pen = new Pen( 0xC87CE8FF, 1.4 );
                  g.drawEllipse( sx - rad, sy - rad, sx + rad, sy + rad );
               }
               else
               {
                  g.pen = new Pen( 0xA8FF5A5A, 1.2 );
                  g.drawEllipse( sx - rad, sy - rad, sx + rad, sy + rad );
                  g.drawLine( sx - 4, sy - 4, sx + 4, sy + 4 );
                  g.drawLine( sx + 4, sy - 4, sx - 4, sy + 4 );
               }
            }
         }
      }
      g.end();
   };

   sPrev.add( rPreTop );
   sPrev.add( rStarFilterTop );
   sPrev.add( this.treeStars );
   sPrev.add( this.progressBarCtrl );
   sPrev.add( this.previewCtrl, 100 );
   gPrev.sizer = sPrev;

   var splitSizer = new HorizontalSizer;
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
      if ( cfg.customColor !== undefined )      { self.customColor = cfg.customColor; self.cbTintColor.setCurrentColor( self.customColor ); self.cbTintColor.setFixedWidth( calcColorComboWidth( self.cbTintColor, 96 ) ); }
      if ( cfg.outputMode !== undefined )       { self.outputMode = cfg.outputMode; self.cbOut.currentItem = self.outputMode; }
      self.actualizarEstiloBotones();
      self.guardarAjustes();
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
         customColor: Parameters.has( "customColor" ) ? Parameters.getUInt( "customColor" ) : self.customColor,
         outputMode: Parameters.has( "outputMode" ) ? Parameters.getInteger( "outputMode" ) : self.outputMode
      };
      self.aplicarObjetoConfig( cfg, skipPreview );
   };

   this.resetearParametros = function()
   {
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
      self.guardarAjustes();
      self.exportarParametrosInstancia();
      this.hasFocus = true;
      this.pushed = false;
      self.newInstance();
   };

   var bReset = makePaddedBtn( this, "Reset", ":/icons/reload.png" );
   bReset.onClick = function() { self.resetearParametros(); };

   var bSavePreset = makePaddedBtn( this, "Save Preset..." );
   bSavePreset.onClick = function()
   {
      var sfd = new SaveFileDialog;
      sfd.caption = "Save NDS preset";
      sfd.filters = new Array( new Array( "JSON Presets", "*.json" ) );
      sfd.initialPath = "NDS_Preset.json";
      if ( sfd.execute() )
      {
         try
         {
            File.writeTextFile( getDialogFilePath( sfd ), JSON.stringify( self.obtenerObjetoConfig(), null, 3 ) );
            self.guardarAjustes();
         }
         catch ( e )
         {
            ( new MessageBox( "Error saving preset: " + e.message, "Error", StdIcon_Error, StdButton_Ok ) ).execute();
         }
      }
   };

   var bLoadPreset = makePaddedBtn( this, "Load Preset..." );
   bLoadPreset.onClick = function()
   {
      var ofd = new OpenFileDialog;
      ofd.caption = "Load NDS preset";
      ofd.filters = new Array( new Array( "JSON Presets", "*.json" ) );
      if ( ofd.execute() )
      {
         try
         {
            self.aplicarObjetoConfig( JSON.parse( File.readTextFile( getDialogFilePath( ofd ) ) ) );
         }
         catch ( e )
         {
            ( new MessageBox( "Error loading preset: " + e.message, "Error", StdIcon_Error, StdButton_Ok ) ).execute();
         }
      }
   };

   var bOk = makePaddedBtn( this, "Apply Spikes", ":/icons/ok.png" );
   bOk.onClick = function()
   {
      self.guardarAjustes();
      self.ok();
   };

   var bCa = makePaddedBtn( this, "Cancel", ":/icons/cancel.png" );
   bCa.onClick = function()
   {
      self.guardarAjustes();
      self.cancel();
   };

   this.onHide = function()
   {
      if ( !self.isHeadless )
         self.guardarAjustes();
   };

   var sBtn = new HorizontalSizer;
   sBtn.spacing = 5;
   sBtn.add( this.newInstanceButton );
   sBtn.add( bReset );
   sBtn.addSpacing( 3 );
   sBtn.add( bSavePreset );
   sBtn.add( bLoadPreset );
   sBtn.addStretch();
   sBtn.add( bOk );
   sBtn.add( bCa );

   var mainS = new VerticalSizer;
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
      this.ejecutarDeteccion();
}
NdsDialog.prototype = new Dialog;

function ejecutarNDS( dlg )
{
   var v = dlg.targetView;
   if ( v == null || v.isNull )
      return;
   var cfg = dlg.obtenerObjetoConfig();
   if ( dlg.detectedStars == null || dlg.detectedStars.length == 0 )
      dlg.ejecutarDeteccion();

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
      newWin.mainView.image.assign( src );
      newWin.mainView.endProcess();
      newWin.show();
      targetView = newWin.mainView;
   }

   targetView.beginProcess();
   var applied = applySpikesToImage( targetView.image, dlg.detectedStars, cfg, function( p, m ) {
      Console.write( "\rNDS: " + m + " (" + p + "%)" );
      processEvents();
   } );
   targetView.endProcess();
   Console.writeln( "" );
   Console.noteln( "Newtonian Diffraction Spikes (nds.js): Applied " + cfg.spikeCount + "-vane spikes to " + applied + " stars in " + targetView.id + "." );
}

function main()
{
   if ( ImageWindow.windows.length == 0 )
   {
      ( new MessageBox( "Please open at least one image before running nds.js.", "Error", StdIcon_Error, StdButton_Ok ) ).execute();
      return;
   }
   if ( Parameters.isViewTarget )
   {
      var dlgInst = new NdsDialog( Parameters.targetView, true );
      ejecutarNDS( dlgInst );
      return;
   }
   var dlg = new NdsDialog( null, false );
   if ( dlg.execute() )
      ejecutarNDS( dlg );
}
main();

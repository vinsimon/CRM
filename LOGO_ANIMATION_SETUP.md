# Logo Animation Setup Instructions

## Overview
A stunning logo animation has been implemented that shows a photo gallery with a camera zoom-out effect, gradually revealing the iSOURCE logo before proceeding to the login page.

## Animation Sequence
1. **Photo Gallery Stage** (2 seconds): Shows a grid of photos in close-up view
2. **Zoom Out Stage** (4 seconds): Camera gradually zooms out while photos become smaller
3. **Logo Reveal Stage** (2 seconds): Logo appears with glassmorphism effect
4. **Complete Stage** (1 second): Fade out and proceed to login

## Replacing Placeholder Images

### Step 1: Get Your Google Drive Image URLs
Since the provided Google Drive folder is private, you need to make your images publicly accessible:

1. Open your Google Drive folder: https://drive.google.com/drive/folders/1L0IJ_RfIGcTqSu_xAqKIai6heh3gHMoD?usp=sharing
2. For each image you want to use:
   - Right-click the image
   - Select "Get link"
   - Change permissions to "Anyone with the link can view"
   - Copy the link

### Step 2: Convert Google Drive Links
Convert the Google Drive sharing links to direct image URLs:

**From:** `https://drive.google.com/file/d/FILE_ID/view?usp=sharing`
**To:** `https://drive.google.com/uc?id=FILE_ID&export=view`

Example:
- Original: `https://drive.google.com/file/d/1ABC123xyz/view?usp=sharing`
- Direct URL: `https://drive.google.com/uc?id=1ABC123xyz&export=view`

### Step 3: Update the Image Array
Edit `/app/frontend/src/components/LogoAnimation.js` and replace the `galleryImages` array:

```javascript
const galleryImages = [
  // Replace these URLs with your actual Google Drive image URLs
  'https://drive.google.com/uc?id=YOUR_IMAGE_1_ID&export=view',
  'https://drive.google.com/uc?id=YOUR_IMAGE_2_ID&export=view',
  'https://drive.google.com/uc?id=YOUR_IMAGE_3_ID&export=view',
  'https://drive.google.com/uc?id=YOUR_IMAGE_4_ID&export=view',
  'https://drive.google.com/uc?id=YOUR_IMAGE_5_ID&export=view',
  'https://drive.google.com/uc?id=YOUR_IMAGE_6_ID&export=view',
  'https://drive.google.com/uc?id=YOUR_IMAGE_7_ID&export=view',
  'https://drive.google.com/uc?id=YOUR_IMAGE_8_ID&export=view',
  'https://drive.google.com/uc?id=YOUR_IMAGE_9_ID&export=view',
  'https://drive.google.com/uc?id=YOUR_IMAGE_10_ID&export=view',
  'https://drive.google.com/uc?id=YOUR_IMAGE_11_ID&export=view',
  'https://drive.google.com/uc?id=YOUR_IMAGE_12_ID&export=view',
];
```

## Animation Features

### Visual Effects
- **Camera Viewfinder**: Realistic camera interface with corner brackets and technical info
- **Glassmorphism Logo**: Modern glass effect with backdrop blur for the logo reveal
- **Progress Bar**: Animated loading progress during the sequence
- **Floating Animation**: Subtle floating effect on gallery photos
- **Responsive Design**: Adapts to mobile and desktop screens

### Customization Options

#### Timing Adjustments
In `LogoAnimation.js`, modify the timeout values:
```javascript
setTimeout(() => {
  setAnimationStage('zooming');
}, 2000); // Gallery stage duration

setTimeout(() => {
  setAnimationStage('logo');
}, 6000); // Total zoom duration

setTimeout(() => {
  setAnimationStage('complete');
  setIsVisible(false);
}, 8000); // Logo display duration
```

#### Grid Layout
Modify the CSS grid in `LogoAnimation.css`:
```css
.photo-gallery {
  grid-template-columns: repeat(4, 1fr); /* 4 columns */
  grid-template-rows: repeat(3, 1fr);    /* 3 rows */
}
```

#### Colors and Effects
Update the background gradient:
```css
.logo-animation-container {
  background: linear-gradient(135deg, #1e3a8a 0%, #3b82f6 50%, #06b6d4 100%);
}
```

## Animation Behavior

### First Visit
- Shows complete animation sequence
- User sees photo gallery → zoom out → logo reveal → login page

### Returning Users
- If user is already logged in (valid token exists), animation is skipped
- User goes directly to their dashboard

### Mobile Experience
- Responsive grid layout (3x4 on tablets, 2x6 on phones)
- Optimized touch interactions
- Smaller logo and text for mobile screens

## Testing the Animation

1. Clear browser localStorage: `localStorage.clear()`
2. Refresh the page to see the animation
3. Check console for any image loading errors
4. Test on different screen sizes

## Troubleshooting

### Images Not Loading
- Verify Google Drive links are public
- Check that URLs are properly formatted
- Test individual image URLs in browser

### Animation Not Showing
- Check browser console for JavaScript errors
- Verify all CSS files are loaded
- Clear browser cache

### Performance Issues
- Optimize image sizes (recommended: 400x300px)
- Consider using compressed images
- Test on slower devices

## File Structure
```
/app/frontend/src/components/
├── LogoAnimation.js      # Main animation component
├── LogoAnimation.css     # Animation styles and effects
└── App.js               # Updated with animation integration
```
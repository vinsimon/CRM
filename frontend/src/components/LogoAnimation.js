import React, { useState, useEffect } from 'react';
import './LogoAnimation.css';

const LogoAnimation = ({ onAnimationComplete }) => {
  const [animationStage, setAnimationStage] = useState('gallery'); // gallery, zooming, logo, complete
  const [isVisible, setIsVisible] = useState(true);

  // Photo gallery images - Replace these URLs with your actual Google Drive images
  const galleryImages = [
    // TODO: Replace with your actual Google Drive photo URLs from:
    // https://drive.google.com/drive/folders/1L0IJ_RfIGcTqSu_xAqKIai6heh3gHMoD?usp=sharing
    
    // Professional photo gallery placeholders - replace with your company photos
    'https://images.unsplash.com/photo-1507643179773-3e975d7ac515?crop=entropy&cs=srgb&fm=jpg&w=400&h=300&fit=crop', // Gallery wall
    'https://images.unsplash.com/photo-1500051638674-ff996a0ec29e?crop=entropy&cs=srgb&fm=jpg&w=400&h=300&fit=crop', // Photos on table
    'https://images.unsplash.com/photo-1576266394503-4999348b5447?crop=entropy&cs=srgb&fm=jpg&w=400&h=300&fit=crop', // Multiple frames
    'https://images.unsplash.com/photo-1614447412838-3f4ebd5c2dc0?crop=entropy&cs=srgb&fm=jpg&w=400&h=300&fit=crop', // Clean gallery
    'https://images.unsplash.com/photo-1661956600684-97d3a4320e45?crop=entropy&cs=srgb&fm=jpg&w=400&h=300&fit=crop', // Person working
    'https://images.pexels.com/photos/296649/pexels-photo-296649.jpeg?auto=compress&cs=tinysrgb&w=400&h=300&fit=crop', // Gallery option
    'https://images.pexels.com/photos/139764/pexels-photo-139764.jpeg?auto=compress&cs=tinysrgb&w=400&h=300&fit=crop', // Photo collection
    'https://images.pexels.com/photos/16771683/pexels-photo-16771683.jpeg?auto=compress&cs=tinysrgb&w=400&h=300&fit=crop', // Professional
    'https://images.pexels.com/photos/11542516/pexels-photo-11542516.jpeg?auto=compress&cs=tinysrgb&w=400&h=300&fit=crop', // Corporate
    'https://images.unsplash.com/photo-1551434678-e076c223a692?crop=entropy&cs=srgb&fm=jpg&w=400&h=300&fit=crop', // Office meeting
    'https://images.unsplash.com/photo-1552664730-d307ca884978?crop=entropy&cs=srgb&fm=jpg&w=400&h=300&fit=crop', // Team collaboration
    'https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?crop=entropy&cs=srgb&fm=jpg&w=400&h=300&fit=crop', // Business workspace
  ];

  useEffect(() => {
    const animationSequence = async () => {
      // Stage 1: Show gallery for 2 seconds
      setTimeout(() => {
        setAnimationStage('zooming');
      }, 2000);

      // Stage 2: Zoom out animation for 4 seconds
      setTimeout(() => {
        setAnimationStage('logo');
      }, 6000);

      // Stage 3: Show logo for 2 seconds
      setTimeout(() => {
        setAnimationStage('complete');
        setIsVisible(false);
      }, 8000);

      // Stage 4: Complete animation
      setTimeout(() => {
        onAnimationComplete();
      }, 9000);
    };

    animationSequence();
  }, [onAnimationComplete]);

  if (!isVisible) return null;

  return (
    <div className="logo-animation-container">
      {/* Photo Gallery Grid */}
      <div className={`photo-gallery ${animationStage}`}>
        {galleryImages.map((image, index) => (
          <div
            key={index}
            className={`photo-item photo-${index + 1}`}
            style={{
              backgroundImage: `url(${image})`,
              animationDelay: `${index * 0.1}s`
            }}
          >
            <img src={image} alt={`Gallery ${index + 1}`} />
          </div>
        ))}
      </div>

      {/* Logo Reveal */}
      <div className={`logo-reveal ${animationStage}`}>
        <div className="logo-container">
          <img
            src="https://customer-assets.emergentagent.com/job_attendance-gps/artifacts/4z15s1ak_ISOURCE%20FINAL_LOGO.jpg"
            alt="iSOURCE Logo"
            className="logo-image"
          />
          <div className="logo-text">
            <h1 className="logo-title">iSource Suites</h1>
            <p className="logo-subtitle">Smart Workforce Management</p>
          </div>
        </div>
      </div>

      {/* Camera Viewfinder Effect */}
      <div className={`camera-viewfinder ${animationStage}`}>
        <div className="viewfinder-corners">
          <div className="corner top-left"></div>
          <div className="corner top-right"></div>
          <div className="corner bottom-left"></div>
          <div className="corner bottom-right"></div>
        </div>
        <div className="viewfinder-info">
          <div className="camera-info">
            <span className="focal-length">24mm</span>
            <span className="aperture">f/2.8</span>
            <span className="iso">ISO 400</span>
          </div>
        </div>
      </div>

      {/* Loading Progress */}
      <div className={`loading-progress ${animationStage}`}>
        <div className="progress-bar">
          <div className="progress-fill"></div>
        </div>
        <p className="loading-text">Loading iSource Suites...</p>
      </div>
    </div>
  );
};

export default LogoAnimation;
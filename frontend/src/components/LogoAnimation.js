import React, { useState, useEffect } from 'react';
import './LogoAnimation.css';

const LogoAnimation = ({ onAnimationComplete }) => {
  const [animationStage, setAnimationStage] = useState('gallery'); // gallery, zooming, logo, complete
  const [isVisible, setIsVisible] = useState(true);

  // Photo gallery images - Replace these URLs with your actual Google Drive images
  const galleryImages = [
    // Placeholder URLs - Replace with your actual Google Drive photo URLs
    'https://images.unsplash.com/photo-1507643179773-3e975d7ac515?w=400&h=300&fit=crop', // Gallery 1
    'https://images.unsplash.com/photo-1500051638674-ff996a0ec29e?w=400&h=300&fit=crop', // Gallery 2
    'https://images.unsplash.com/photo-1576266394503-4999348b5447?w=400&h=300&fit=crop', // Gallery 3
    'https://images.unsplash.com/photo-1497366216548-37526070297c?w=400&h=300&fit=crop', // Gallery 4
    'https://images.unsplash.com/photo-1523365280197-f1783db9fe62?w=400&h=300&fit=crop', // Gallery 5
    'https://images.unsplash.com/photo-1517077304055-6e89abbf09b0?w=400&h=300&fit=crop', // Gallery 6
    'https://images.unsplash.com/photo-1531058020387-3be344556be6?w=400&h=300&fit=crop', // Gallery 7
    'https://images.unsplash.com/photo-1513475382585-d06e58bcb0e0?w=400&h=300&fit=crop', // Gallery 8
    'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=400&h=300&fit=crop', // Gallery 9
    'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=400&h=300&fit=crop', // Gallery 10
    'https://images.unsplash.com/photo-1472214103451-9374bd1c798e?w=400&h=300&fit=crop', // Gallery 11
    'https://images.unsplash.com/photo-1513475382585-d06e58bcb0e0?w=400&h=300&fit=crop', // Gallery 12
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
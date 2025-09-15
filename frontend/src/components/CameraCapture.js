import React, { useRef, useState, useEffect } from 'react';
import { Button } from './ui/button';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog';
import { Camera, X, RotateCcw, Check } from 'lucide-react';
import { toast } from 'sonner';

const CameraCapture = ({ isOpen, onClose, onCapture, attendanceType }) => {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const [stream, setStream] = useState(null);
  const [capturedImage, setCapturedImage] = useState(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (isOpen) {
      startCamera();
    } else {
      stopCamera();
    }

    return () => {
      stopCamera();
    };
  }, [isOpen]);

  const startCamera = async () => {
    try {
      setError(null);
      setIsCapturing(false);
      setCapturedImage(null);

      // Request camera permissions - prefer front camera for employee photos
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user', // Front camera
          width: { ideal: 640 },
          height: { ideal: 480 },
          aspectRatio: { ideal: 4/3 }
        },
        audio: false
      });

      setStream(mediaStream);
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
    } catch (err) {
      console.error('Camera access error:', err);
      setError(getErrorMessage(err));
    }
  };

  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
  };

  const getErrorMessage = (err) => {
    if (err.name === 'NotAllowedError') {
      return 'Camera permission denied. Please allow camera access and try again.';
    } else if (err.name === 'NotFoundError') {
      return 'No camera found on this device.';
    } else if (err.name === 'NotSupportedError') {
      return 'Camera is not supported on this device.';
    } else {
      return 'Failed to access camera. Please check your camera settings.';
    }
  };

  const capturePhoto = () => {
    if (!videoRef.current || !canvasRef.current) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const context = canvas.getContext('2d');

    // Set canvas dimensions to match video
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    // Draw video frame to canvas
    context.drawImage(video, 0, 0, canvas.width, canvas.height);

    // Convert to blob with medium quality (as per user request)
    canvas.toBlob((blob) => {
      if (blob) {
        const imageUrl = URL.createObjectURL(blob);
        setCapturedImage({ blob, url: imageUrl });
        setIsCapturing(true);
      }
    }, 'image/jpeg', 0.7); // 0.7 quality = medium quality
  };

  const retakePhoto = () => {
    if (capturedImage) {
      URL.revokeObjectURL(capturedImage.url);
      setCapturedImage(null);
    }
    setIsCapturing(false);
  };

  const confirmPhoto = () => {
    if (capturedImage) {
      onCapture(capturedImage.blob);
      onClose();
    }
  };

  const skipPhoto = () => {
    toast.warning('Attendance recorded without photo');
    onCapture(null); // No photo
    onClose();
  };

  const handleClose = () => {
    if (capturedImage) {
      URL.revokeObjectURL(capturedImage.url);
      setCapturedImage(null);
    }
    setIsCapturing(false);
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center">
            <Camera className="h-5 w-5 mr-2" />
            Take {attendanceType === 'time_in' ? 'Time In' : 'Time Out'} Photo
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {error ? (
            <Card className="border-red-200 bg-red-50">
              <CardContent className="p-4">
                <div className="text-center space-y-3">
                  <div className="text-red-600">
                    <Camera className="h-12 w-12 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">{error}</p>
                  </div>
                  <div className="space-y-2">
                    <Button 
                      onClick={startCamera} 
                      size="sm" 
                      className="w-full"
                    >
                      Try Again
                    </Button>
                    <Button 
                      onClick={skipPhoto} 
                      variant="outline" 
                      size="sm" 
                      className="w-full"
                    >
                      Continue Without Photo
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {/* Camera Preview or Captured Image */}
              <div className="relative bg-gray-100 rounded-lg overflow-hidden aspect-[4/3]">
                {capturedImage ? (
                  <img 
                    src={capturedImage.url} 
                    alt="Captured" 
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                )}
                
                {/* Overlay guide */}
                {!capturedImage && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="border-2 border-white border-dashed rounded-full w-48 h-48 flex items-center justify-center">
                      <div className="text-white text-center">
                        <Camera className="h-8 w-8 mx-auto mb-2" />
                        <p className="text-sm">Position your face here</p>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Canvas for photo capture (hidden) */}
              <canvas 
                ref={canvasRef} 
                style={{ display: 'none' }} 
              />

              {/* Action Buttons */}
              <div className="flex space-x-2">
                {capturedImage ? (
                  <>
                    <Button 
                      onClick={retakePhoto} 
                      variant="outline" 
                      className="flex-1"
                    >
                      <RotateCcw className="h-4 w-4 mr-2" />
                      Retake
                    </Button>
                    <Button 
                      onClick={confirmPhoto} 
                      className="flex-1 bg-green-600 hover:bg-green-700"
                    >
                      <Check className="h-4 w-4 mr-2" />
                      Use Photo
                    </Button>
                  </>
                ) : (
                  <>
                    <Button 
                      onClick={skipPhoto} 
                      variant="outline" 
                      className="flex-1" 
                      size="sm"
                    >
                      Skip Photo
                    </Button>
                    <Button 
                      onClick={capturePhoto} 
                      className="flex-1 bg-indigo-600 hover:bg-indigo-700"
                      disabled={!stream}
                    >
                      <Camera className="h-4 w-4 mr-2" />
                      Capture
                    </Button>
                  </>
                )}
              </div>

              {/* Instructions */}
              <div className="text-center text-sm text-gray-500">
                {capturedImage ? (
                  <p>Review your photo and confirm to proceed</p>
                ) : (
                  <p>Position your face in the circle and click capture</p>
                )}
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default CameraCapture;
import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'เกิดข้อผิดพลาดที่ไม่คาดคิด',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('App ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FFFBEB] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border-2 border-[#F9A8D4] rounded-3xl p-6 text-center space-y-4 shadow-lg">
            <div className="text-4xl">🐻</div>
            <h2 className="font-display font-bold text-xl text-[#4A2511]">
              ระบบพบข้อผิดพลาดชั่วคราว
            </h2>
            <p className="text-sm text-[#7C4D33]">
              ลองกดรีเฟรชหน้าใหม่อีกครั้งนะคะ ข้อมูลในฐานข้อมูลกลางยังคงปลอดภัยค่ะ
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[44px] px-5 rounded-2xl bg-[#F472B6] hover:bg-[#EC4899] text-white font-display font-bold text-sm cursor-pointer"
            >
              โหลดหน้าใหม่
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

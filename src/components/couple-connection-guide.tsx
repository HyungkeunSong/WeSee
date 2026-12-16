'use client';

import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { IS_TOSS } from '@/lib/platform';

export function CoupleConnectionGuide() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    // 한 번이라도 가이드를 본 적이 있는지 확인
    const hasSeenGuide = localStorage.getItem('hasSeenCoupleGuide');
    if (!hasSeenGuide) {
      setShow(true);
    }
  }, []);

  const handleClose = () => {
    localStorage.setItem('hasSeenCoupleGuide', 'true');
    setShow(false);
  };

  // 앱인토스는 진입 즉시 뜨는 팝업 금지 → 홈의 인라인 카드와 프로필 화면 안내로 대신함
  if (!show || IS_TOSS) return null;

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 animate-in fade-in">
      <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl animate-in slide-in-from-bottom-4">
        {/* 닫기 버튼 */}
        <div className="flex justify-end mb-2">
          <button
            onClick={handleClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X size={20} className="text-gray-500" />
          </button>
        </div>

        {/* 타이틀 */}
        <div className="text-center mb-6">
          <div className="text-5xl mb-3">💑</div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">
            배우자와 연결하는 법
          </h2>
          <p className="text-sm text-gray-600">
            연결하면 두 사람의 수입·지출이 한 캘린더에 합쳐져요
          </p>
        </div>

        {/* 단계별 가이드 */}
        <div className="space-y-4 mb-6">
          <div className="flex gap-3">
            <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0">
              <span className="text-blue-600 font-bold">1</span>
            </div>
            <div>
              <h3 className="font-semibold text-gray-900 mb-1">
                코드 만들기
              </h3>
              <p className="text-sm text-gray-600">
                한 명이 ‘내가 초대하기’에서 코드를 만들어요
              </p>
            </div>
          </div>

          <div className="flex gap-3">
            <div className="w-8 h-8 rounded-full bg-purple-100 flex items-center justify-center flex-shrink-0">
              <span className="text-purple-600 font-bold">2</span>
            </div>
            <div>
              <h3 className="font-semibold text-gray-900 mb-1">
                코드 보내기
              </h3>
              <p className="text-sm text-gray-600">
                카카오톡이나 문자로 배우자에게 보내요
              </p>
            </div>
          </div>

          <div className="flex gap-3">
            <div className="w-8 h-8 rounded-full bg-pink-100 flex items-center justify-center flex-shrink-0">
              <span className="text-pink-600 font-bold">3</span>
            </div>
            <div>
              <h3 className="font-semibold text-gray-900 mb-1">
                코드 입력하기
              </h3>
              <p className="text-sm text-gray-600">
                받은 사람은 ‘받은 코드 입력’에 넣어요
              </p>
            </div>
          </div>
        </div>

        {/* 확인 버튼 */}
        <button
          onClick={handleClose}
          className="w-full py-3 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white rounded-xl font-semibold transition-all"
        >
          확인
        </button>

      </div>
    </div>
  );
}

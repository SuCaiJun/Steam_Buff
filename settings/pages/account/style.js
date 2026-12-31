/*
 * @Author        : Ricky
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 用户中心|页面样式
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
((root) => {
  "use strict";

  const STYLE = `
    .account-api-card .setting-mode-option:focus-within {
      box-shadow: var(--st-control-focus-shadow);
    }
    .account-api-card [data-account-status]:empty { display: none; }
    .account-api-card [data-account-status]:not(:empty) { padding: 0 16px 12px; }
    .account-device-login .settings-dialog-message {
      display: grid;
      justify-items: center;
      gap: 12px;
      overflow-wrap: anywhere;
    }
    .account-device-login img { max-width: 100%; height: auto; }
    .account-device-login .login-copy-field {
      width: 100%;
      min-width: 0;
      white-space: normal;
      overflow-wrap: anywhere;
      height: auto;
    }
    .account-device-login .login-copy-field:first-of-type {
      font-size: 18px;
      font-weight: 600;
      letter-spacing: .08em;
    }
    .uc-root .welcome-actions { flex-wrap: wrap; }
    @media (max-width: 600px) {
      .account-api-card .settings-row { flex-wrap: wrap; }
      .account-api-card .setting-mode { width: 100%; min-width: 0; }
    }
    .uc-btn:focus-visible,
    .uc-link:focus-visible,
    .uc-tile:focus-visible,
    .auth-code:focus-visible,
    .auth-copy:focus-visible {
      outline: 2px solid var(--st-color-steam-blue);
      outline-offset: 2px;
    }

    .content-swap[data-active="account"] {
      min-height: 100%;
      display: flex;
      flex-direction: column;
    }

    .uc-root {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 16px;
      color: var(--st-color-text-primary);
    }

    .uc-service-attribution {
      margin-top: auto;
      margin-bottom: -18px;
      padding-top: 24px;
      color: var(--st-color-text-faint);
      font-size: 11px;
      line-height: 1.4;
      text-align: center;
    }

    .uc-service-attribution a {
      color: inherit;
      text-decoration: none;
    }

    .uc-service-attribution a:hover,
    .uc-service-attribution a:focus-visible {
      color: inherit;
      text-decoration: underline;
    }

    .uc-card {
      position: relative;
      box-sizing: border-box;
      min-width: 0;
      border: 1px solid var(--st-color-white-alpha-06);
      border-radius: 6px;
      padding: 20px;
      background: var(--st-color-bg-card);
      overflow: hidden;
    }

    .uc-alert {
      min-height: 28px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      border-radius: 4px;
      padding: 0 12px;
      color: var(--st-color-bg-body);
      background: var(--st-color-gold);
      font-size: 12px;
      font-weight: 600;
      line-height: 1.4;
    }

    .uc-alert button {
      border: 0;
      color: inherit;
      background: transparent;
      cursor: pointer;
      font: inherit;
      text-decoration: underline;
    }

    .uc-user-card {
      min-height: 120px;
      display: grid;
      grid-template-columns: auto minmax(0, 1fr) auto;
      align-items: center;
      gap: 18px;
      padding: 24px;
      background: var(--st-color-bg-card);
    }

    .uc-user-card.guest,
    .uc-user-card.device {
      grid-template-columns: minmax(0, 1fr);
      justify-items: center;
      text-align: center;
    }

    .uc-avatar {
      width: 72px;
      height: 72px;
      display: grid;
      place-items: center;
      border: 2px solid var(--st-color-white-alpha-10);
      border-radius: 50%;
      background: var(--st-color-bg-input-focus-alt);
      color: var(--st-color-text-muted);
      overflow: hidden;
    }

    .uc-avatar.sponsor {
      border-color: var(--st-color-gold);
      box-shadow: 0 0 0 1px var(--st-color-gold-shadow-alpha-32), 0 0 18px var(--st-color-gold-alpha-16);
    }

    .uc-avatar img {
      width: 100%;
      height: 100%;
      display: block;
      object-fit: cover;
    }

    .uc-avatar svg {
      width: 34px;
      height: 34px;
    }

    .uc-guest-copy {
      display: grid;
      gap: 10px;
      justify-items: center;
    }

    .uc-guest-copy h3,
    .uc-info h3,
    .uc-device-title {
      margin: 0;
      color: var(--st-color-white);
      font-size: 20px;
      font-weight: 600;
      line-height: 1.25;
      letter-spacing: 0;
    }

    .uc-guest-copy p {
      margin: 0;
      color: var(--st-color-text-muted);
      font-size: 12px;
      line-height: 1.5;
    }

    .uc-info {
      min-width: 0;
      display: grid;
      gap: 8px;
    }

    .uc-name-line {
      min-width: 0;
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
    }

    .uc-name-line h3 {
      min-width: 0;
      max-width: 100%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .uc-badge {
      position: relative;
      height: 20px;
      display: inline-flex;
      align-items: center;
      border-radius: 999px;
      padding: 0 8px;
      color: var(--st-color-gold-contrast);
      background: var(--st-color-gold);
      font-size: 11px;
      font-weight: 700;
      line-height: 20px;
      white-space: nowrap;
    }

    .uc-badge.sponsor.expiring::after {
      content: "";
      position: absolute;
      top: -2px;
      right: -2px;
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: var(--st-color-danger-strong);
      box-shadow: 0 0 8px var(--st-color-danger-alpha-72);
    }

    .uc-badge.normal {
      color: var(--st-color-text-muted);
      background: var(--st-color-surface-status-off);
      font-weight: 600;
    }

    .uc-subline {
      min-width: 0;
      display: flex;
      align-items: center;
      gap: 6px;
      color: var(--st-color-text-muted);
      font-size: 12px;
      line-height: 1.4;
    }

    .uc-id-copy {
      min-width: 0;
      border: 0;
      padding: 0;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      color: var(--st-color-text-muted);
      background: transparent;
      cursor: pointer;
      font: inherit;
      text-align: left;
    }

    .uc-id-copy span:first-child {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .uc-copy-mark {
      width: 13px;
      height: 13px;
      opacity: 0;
      transition: opacity .14s ease, color .14s ease;
      flex: 0 0 auto;
    }

    .uc-id-copy:hover,
    .uc-id-copy:focus {
      color: var(--st-color-steam-blue);
    }

    .uc-id-copy:hover .uc-copy-mark,
    .uc-id-copy:focus .uc-copy-mark {
      opacity: 1;
    }

    .uc-user-actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: 8px;
    }

    .uc-btn {
      height: 32px;
      border: 1px solid var(--st-color-steam-blue-alpha-26);
      border-radius: 4px;
      padding: 0 14px;
      color: var(--st-color-text-primary);
      background: var(--st-color-black-alpha-12);
      cursor: pointer;
      font-size: 13px;
      line-height: 30px;
      transition: border-color .15s ease, background-color .15s ease, color .15s ease, box-shadow .15s ease;
    }

    .uc-btn:hover:not(:disabled) {
      color: var(--st-color-white);
      border-color: var(--st-color-steam-blue-alpha-48);
      background: var(--st-color-primary-alpha-08);
    }

    .uc-btn.primary {
      border-color: var(--st-color-primary-alpha-70);
      color: var(--st-color-white);
      background: var(--st-dialog-primary-bg);
    }

    .uc-btn.danger {
      border-color: var(--st-color-danger-alpha-62);
      color: var(--st-color-white);
      background: var(--st-color-danger-alpha-72);
    }

    .uc-btn:disabled {
      color: var(--st-color-text-disabled-strong);
      background: var(--st-color-black-alpha-35);
      border-color: var(--st-color-white-alpha-08);
      cursor: not-allowed;
    }

    .uc-section-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 12px;
      margin-bottom: 12px;
    }

    .uc-section-head h3 {
      margin: 0;
      color: var(--st-color-white);
      font-size: 15px;
      font-weight: 600;
      line-height: 1.35;
      letter-spacing: 0;
    }

    .uc-link {
      border: 0;
      padding: 0;
      color: var(--st-color-gold);
      background: transparent;
      cursor: pointer;
      font-size: 12px;
      line-height: 1.4;
      text-decoration: none;
      white-space: nowrap;
      max-width: 100%;
      overflow-wrap: anywhere;
    }

    .uc-link:hover {
      color: var(--st-color-warning-hover-text);
    }

    .uc-usage-head {
      margin-bottom: 12px;
    }

    .uc-sponsor-hint {
      color: var(--st-color-text-muted);
      font-size: 12px;
      white-space: normal;
    }

    .uc-sponsor-hint span {
      color: var(--st-color-gold);
    }

    .uc-usage-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
    }

    .uc-tile {
      position: relative;
      box-sizing: border-box;
      min-width: 0;
      min-height: 88px;
      border: 1px solid transparent;
      border-radius: 6px;
      padding: 14px 16px;
      display: grid;
      gap: 10px;
      color: var(--st-color-text-primary);
      background: var(--st-color-bg-card);
      cursor: pointer;
      font: inherit;
      text-align: left;
      transition: background-color .15s ease, border-color .15s ease, transform .15s ease;
    }

    .uc-tile:hover {
      border-color: var(--st-color-primary-alpha-55);
      background: var(--st-color-surface-subtle-hover);
    }

    .uc-tile-top {
      display: flex;
      align-items: center;
      gap: 6px;
      color: var(--st-color-text-muted);
      font-size: 12px;
      line-height: 1.3;
    }

    .uc-tile-top svg {
      width: 12px;
      height: 12px;
      flex: 0 0 auto;
    }

    .uc-tile-main {
      min-width: 0;
      display: flex;
      align-items: baseline;
      gap: 4px;
      color: var(--st-color-white);
      line-height: 1;
    }

    .uc-num {
      color: var(--st-color-white);
      font-size: 24px;
      font-weight: 600;
      letter-spacing: 0;
    }

    .uc-denom,
    .uc-unit {
      color: var(--st-color-text-muted);
      font-size: 12px;
      line-height: 1.2;
    }

    .uc-denom {
      font-size: 14px;
    }

    .uc-denom.gold {
      color: var(--st-color-gold);
    }

    .uc-tile-foot {
      min-height: 14px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      color: var(--st-color-text-muted);
      font-size: 12px;
      line-height: 1.2;
    }

    .uc-mini-progress {
      width: 100%;
      height: 2px;
      border-radius: 999px;
      background: var(--st-color-bg-body);
      overflow: hidden;
    }

    .uc-mini-progress span {
      height: 100%;
      display: block;
      border-radius: inherit;
      background: var(--st-color-primary);
    }

    .uc-mini-progress.warn span {
      background: var(--st-color-warning-strong);
    }

    .uc-mini-progress.infinite span {
      width: 100% !important;
      background: var(--st-color-gold);
    }

    .uc-status {
      height: 24px;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      border-radius: 999px;
      padding: 0 10px;
      color: var(--st-color-white);
      background: var(--st-color-success-soft);
      font-size: 12px;
      font-weight: 600;
      line-height: 24px;
    }

    .uc-status.off {
      color: var(--st-color-text-muted);
      background: var(--st-color-surface-status-off);
    }

    .uc-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: currentColor;
      animation: ucPulse 2.4s ease-in-out infinite;
    }

    @keyframes ucPulse {
      0%,
      100% {
        transform: scale(.92);
        opacity: .68;
      }
      50% {
        transform: scale(1.12);
        opacity: 1;
      }
    }

    .uc-warn-once .uc-num {
      animation: ucBlink .9s ease-out 1;
    }

    @keyframes ucBlink {
      0%,
      100% {
        color: var(--st-color-white);
      }
      45% {
        color: var(--st-color-warning-strong);
      }
    }

    .uc-locked-card {
      min-height: 132px;
    }

    .uc-preview {
      filter: blur(2px);
      opacity: .48;
      pointer-events: none;
      user-select: none;
    }

    .uc-lock {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
      align-content: center;
      gap: 10px;
      color: var(--st-color-white);
      background: var(--st-color-black-alpha-42);
      font-size: 14px;
      font-weight: 600;
      text-align: center;
    }

    .uc-skeleton {
      width: min(280px, 100%);
      height: 12px;
      border-radius: 999px;
      background: linear-gradient(90deg, var(--st-color-white-alpha-06), var(--st-color-white-alpha-14), var(--st-color-white-alpha-06));
      background-size: 220% 100%;
      animation: ucSkeleton 1.2s ease-in-out infinite;
    }

    @keyframes ucSkeleton {
      0% {
        background-position: 120% 0;
      }
      100% {
        background-position: -120% 0;
      }
    }

    .uc-device-box {
      width: min(440px, 100%);
      display: grid;
      gap: 12px;
      text-align: left;
    }

    .auth-status,
    .auth-block {
      min-height: 24px;
      display: grid;
      grid-template-columns: 68px minmax(0, 1fr);
      align-items: center;
      gap: 12px;
      color: var(--st-color-text-muted);
      font-size: 13px;
      line-height: 1.45;
    }

    .auth-status strong {
      color: var(--st-color-text-secondary-alt);
      font-weight: 500;
      overflow-wrap: anywhere;
    }

    .auth-field {
      align-items: start;
    }

    .auth-block > span,
    .auth-field > span {
      color: var(--st-color-text-muted);
      padding-top: 8px;
    }

    .auth-code,
    .auth-copy {
      box-sizing: border-box;
      width: 100%;
      min-width: 0;
      border: 1px solid var(--st-color-steam-blue-alpha-28);
      border-radius: 4px;
      padding: 8px 10px;
      background: var(--st-color-deep-alpha-58);
      cursor: pointer;
      outline: 0;
      transition: border-color .15s ease, background-color .15s ease, box-shadow .15s ease;
      user-select: all;
    }

    .auth-code {
      color: var(--st-color-white);
      font-family: Consolas, "Microsoft YaHei", monospace;
      font-size: 17px;
      line-height: 1.4;
      font-weight: 600;
      letter-spacing: 1px;
      text-align: center;
      text-transform: uppercase;
    }

    .auth-copy {
      color: var(--st-color-steam-blue);
      font: inherit;
      font-size: 13px;
      line-height: 1.4;
      text-align: left;
    }

    .auth-code:hover,
    .auth-code:focus,
    .auth-copy:hover,
    .auth-copy:focus {
      border-color: var(--st-color-steam-blue-alpha-72);
      background: var(--st-color-deep-alpha-72);
      box-shadow: 0 0 0 1px var(--st-color-steam-blue-alpha-18);
    }

    .auth-msg {
      min-height: 18px;
      color: var(--st-color-success-text);
      font-size: 12px;
      line-height: 1.5;
    }

    .auth-msg[hidden] {
      display: none;
    }

    @media (max-width: 760px) {
      .uc-user-card {
        grid-template-columns: auto minmax(0, 1fr);
      }

      .uc-user-actions {
        grid-column: 1 / -1;
        justify-content: flex-start;
      }

    }

    @media (max-width: 640px) {
      .uc-card,
      .uc-user-card {
        padding: 16px;
      }

      .uc-usage-grid {
        grid-template-columns: minmax(0, 1fr);
      }

      .auth-status,
      .auth-block {
        grid-template-columns: minmax(0, 1fr);
        gap: 4px;
      }
    }

    /* 用户中心对齐设计稿外观 */
    .uc-root {
      gap: 20px;
    }

    .uc-card {
      border-color: var(--st-color-white-alpha-04);
      border-radius: 8px;
      background: var(--st-color-bg-card);
    }

    .uc-alert {
      min-height: 28px;
      border: 1px solid var(--st-color-gold-alpha-40);
      color: var(--st-color-gold);
      background: var(--st-color-gold-alpha-12);
      font-size: 12px;
      font-weight: 500;
    }

    .uc-alert button {
      color: var(--st-color-gold);
    }

    .uc-user-card:not(.guest):not(.device) {
      position: relative;
      height: 140px;
      min-height: 140px;
      border-radius: 8px;
      padding: 0 28px;
      grid-template-columns: auto minmax(0, 1fr) auto;
      gap: 20px;
      overflow: hidden;
      background: var(--st-color-bg-card);
      border: 1px solid var(--st-color-white-alpha-04);
    }

    .uc-user-card:not(.guest):not(.device)::after {
      content: "";
      position: absolute;
      top: -20px;
      right: -30px;
      width: 200px;
      height: 200px;
      border-radius: 50%;
      background: none;
      pointer-events: none;
    }

    .uc-avatar {
      width: 80px;
      height: 80px;
      border: 1px solid var(--st-color-white-alpha-08);
      background: var(--st-color-bg-card);
    }

    .uc-avatar.sponsor {
      border: 2px solid transparent;
      background: var(--st-dialog-surface);
      border-color: var(--st-color-gold);
      box-shadow: none;
    }

    .uc-avatar svg {
      width: 48px;
      height: 48px;
      opacity: .4;
    }

    .uc-info {
      gap: 6px;
      position: relative;
      z-index: 1;
    }

    .uc-name-line {
      gap: 10px;
      margin-bottom: 0;
    }

    .uc-name-line h3 {
      max-width: 240px;
      color: var(--st-color-white);
      font-size: 22px;
      font-weight: 600;
    }

    .uc-badge {
      height: 22px;
      border: 1px solid var(--st-color-white-alpha-12);
      border-radius: 11px;
      padding: 0 10px;
      color: var(--st-color-text-muted);
      background: transparent;
      font-size: 11px;
      font-weight: 500;
      line-height: 20px;
    }

    .uc-badge.sponsor {
      border-color: var(--st-color-gold);
      color: var(--st-color-gold);
      background: transparent;
    }

    .uc-badge.sponsor::before {
      content: "\\25C6";
      margin-right: 4px;
      font-size: 8px;
    }

    .uc-badge.normal {
      color: var(--st-color-text-muted);
      background: transparent;
      font-weight: 500;
    }

    .uc-subline {
      color: var(--st-color-text-muted);
      font-size: 13px;
      font-family: "SF Mono", Consolas, monospace;
    }

    .uc-subline + .uc-subline {
      font-family: inherit;
      font-size: 12px;
    }

    .uc-id-copy:hover,
    .uc-id-copy:focus {
      color: var(--st-color-primary);
    }

    .uc-user-actions {
      position: relative;
      z-index: 1;
      align-items: center;
      gap: 8px;
    }

    .uc-btn {
      height: 34px;
      border-radius: 17px;
      border-color: var(--st-color-white-alpha-06);
      color: var(--st-color-text-muted);
      background: var(--st-color-white-alpha-04);
      line-height: 32px;
    }

    .uc-btn:hover:not(:disabled) {
      border-color: var(--st-color-primary-alpha-30);
      color: var(--st-color-primary);
      background: var(--st-color-primary-alpha-10);
    }

    .uc-btn.primary {
      height: 36px;
      border-radius: 4px;
      border-color: transparent;
      background: var(--st-dialog-primary-bg);
      box-shadow: none;
    }

    .uc-btn.danger {
      border-color: var(--st-color-danger-alpha-35);
      color: var(--st-color-danger-soft-text);
      background: var(--st-color-danger-alpha-12);
    }

    .uc-user-card.guest.uc-welcome-hero {
      position: relative;
      min-height: 240px;
      border-radius: 10px;
      padding: 36px 40px;
      display: grid;
      grid-template-columns: 1fr 260px;
      align-items: center;
      justify-items: stretch;
      gap: 32px;
      overflow: hidden;
      text-align: left;
      background: var(--st-color-bg-card);
      border: 1px solid var(--st-color-white-alpha-05);
    }

    .uc-user-card.guest.uc-welcome-hero::before {
      content: "";
      position: absolute;
      inset: 0;
      background-image: none;
      background-size: 32px 32px;
      pointer-events: none;
    }

    .uc-guest-copy {
      position: relative;
      z-index: 1;
      max-width: 440px;
      justify-items: start;
      gap: 10px;
      text-align: left;
    }

    .uc-eyebrow {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      border: 1px solid var(--st-color-primary-alpha-25);
      border-radius: 20px;
      padding: 4px 10px;
      color: var(--st-color-primary);
      background: var(--st-color-primary-alpha-10);
      font-size: 11px;
      letter-spacing: .3px;
    }

    .uc-eyebrow::before {
      content: "";
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: var(--st-color-primary);
      box-shadow: 0 0 8px var(--st-color-primary);
    }

    .uc-guest-copy h3 {
      color: var(--st-color-white);
      font-size: 26px;
      font-weight: 700;
      line-height: 1.25;
    }

    .uc-guest-copy p {
      max-width: 440px;
      color: var(--st-color-text-muted);
      font-size: 13px;
      line-height: 1.6;
    }

    .uc-login-btn {
      margin-top: 2px;
      padding: 0 24px;
      border-radius: 6px;
      box-shadow: 0 4px 14px var(--st-color-primary-alpha-30);
    }

    .uc-welcome-art {
      position: relative;
      z-index: 1;
      width: 240px;
      height: 220px;
      margin: 0 auto;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .uc-orbit {
      position: absolute;
      border: 1px solid var(--st-color-primary-alpha-18);
      border-radius: 50%;
    }

    .uc-orbit.o1 {
      width: 220px;
      height: 220px;
      animation: ucOrbit 20s linear infinite;
    }

    .uc-orbit.o2 {
      width: 160px;
      height: 160px;
      border-color: var(--st-color-gold-alpha-14);
      animation: ucOrbit 14s linear infinite reverse;
    }

    .uc-orbit.o3 {
      width: 100px;
      height: 100px;
      border-color: var(--st-color-primary-alpha-28);
      animation: ucOrbit 8s linear infinite;
    }

    .uc-orbit::after {
      content: "";
      position: absolute;
      top: -3.5px;
      left: 50%;
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: var(--st-color-primary);
      box-shadow: 0 0 14px var(--st-color-primary);
      transform: translateX(-50%);
    }

    .uc-orbit.o2::after {
      top: -3px;
      width: 6px;
      height: 6px;
      background: var(--st-color-gold);
      box-shadow: 0 0 12px var(--st-color-gold);
    }

    @keyframes ucOrbit {
      to {
        transform: rotate(360deg);
      }
    }

    @keyframes ucRefreshSpin {
      to {
        transform: rotate(360deg);
      }
    }

    .uc-art-key {
      position: relative;
      z-index: 2;
      width: 68px;
      height: 68px;
      border: 1px solid var(--st-color-primary-alpha-45);
      border-radius: 16px;
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--st-color-primary-light);
      background: var(--st-color-primary-surface);
      box-shadow:
        0 0 36px var(--st-color-primary-alpha-35),
        inset 0 1px 0 var(--st-color-white-alpha-12);
      backdrop-filter: blur(10px);
    }

    .uc-art-key svg {
      width: 32px;
      height: 32px;
    }

    .uc-usage-card {
      margin: 0 8px;
      padding: 0;
      overflow: hidden;
      background: var(--st-color-bg-card);
    }

    .uc-usage-card .uc-section-head {
      margin: 0;
      border-bottom: 1px solid var(--st-color-white-alpha-04);
      padding: 16px 24px;
    }

    .uc-usage-card .uc-section-head h3 {
      color: var(--st-color-white);
      font-size: 15px;
      font-weight: 600;
    }

    .uc-sponsor-hint {
      color: var(--st-color-gold);
      font-size: 11px;
    }

    .uc-usage-grid {
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 0;
    }

    .uc-tile {
      min-height: 138px;
      border: 0;
      border-right: 1px solid var(--st-color-white-alpha-05);
      border-radius: 0;
      padding: 22px 20px 20px;
      gap: 10px;
      background: transparent;
    }

    .uc-tile:last-child {
      border-right: 0;
    }

    .uc-tile:hover {
      border-color: var(--st-color-white-alpha-05);
      background: var(--st-color-white-alpha-02);
      transform: none;
    }

    .uc-tile-top {
      gap: 6px;
      margin-bottom: 4px;
      color: var(--st-color-text-muted);
      font-size: 12px;
    }

    .uc-tile-top svg {
      width: 14px;
      height: 14px;
    }

    .uc-tile-main {
      min-height: 30px;
      margin-bottom: 0;
      color: var(--st-color-white);
    }

    .uc-num {
      font-size: 28px;
      font-weight: 700;
      line-height: 1;
    }

    .uc-unit {
      font-size: 13px;
    }

    .uc-denom {
      color: var(--st-color-text-muted);
      font-size: 14px;
      font-weight: 500;
    }

    .uc-tile-foot {
      min-height: 16px;
      color: var(--st-color-text-muted);
      font-size: 11px;
    }

    .uc-mini-progress {
      height: 3px;
      border-radius: 2px;
      background: var(--st-color-white-alpha-05);
    }

    .uc-mini-progress span {
      background: var(--st-color-primary);
    }

    .uc-mini-progress.warn span {
      background: var(--st-color-gold);
    }

    .uc-status {
      height: 20px;
      border: 1px solid var(--st-color-success-alpha-30);
      border-radius: 10px;
      padding: 0 10px;
      color: var(--st-color-success-soft);
      background: var(--st-color-success-alpha-12);
      font-size: 11px;
      font-weight: 400;
      line-height: 18px;
    }

    .uc-status.off {
      border: 1px solid var(--st-color-white-alpha-08);
      color: var(--st-color-text-faint);
      background: var(--st-color-white-alpha-04);
    }

    @media (max-width: 820px) {
      .uc-usage-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }

      .uc-tile:nth-child(2n) {
        border-right: 0;
      }

      .uc-user-card.guest.uc-welcome-hero {
        grid-template-columns: minmax(0, 1fr);
      }

      .uc-welcome-art {
        display: none;
      }
    }

    @media (max-width: 640px) {
      .uc-user-card:not(.guest):not(.device) {
        height: auto;
        min-height: 0;
        grid-template-columns: auto minmax(0, 1fr);
        padding: 18px;
      }

      .uc-user-actions {
        grid-column: 1 / -1;
        justify-content: flex-start;
      }

      .uc-usage-grid {
        grid-template-columns: minmax(0, 1fr);
      }

      .uc-tile {
        border-right: 0;
        border-bottom: 1px solid var(--st-color-white-alpha-05);
      }

      .uc-tile:last-child {
        border-bottom: 0;
      }
    }

    .welcome-view,
    .logged-view {
      display: block;
    }

    .welcome-hero {
      position: relative;
      min-height: 240px;
      border-radius: 10px;
      padding: 36px 40px;
      margin-bottom: 28px;
      display: grid;
      grid-template-columns: 1fr 260px;
      align-items: center;
      gap: 32px;
      overflow: hidden;
      background: var(--st-color-bg-card);
      border: 1px solid var(--st-color-white-alpha-05);
    }

    .welcome-hero::before {
      content: "";
      position: absolute;
      inset: 0;
      background-image: none;
      background-size: 32px 32px;
      pointer-events: none;
    }

    .welcome-text {
      position: relative;
      z-index: 2;
      max-width: 440px;
    }

    .welcome-eyebrow {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      border: 1px solid var(--st-color-primary-alpha-25);
      border-radius: 20px;
      padding: 4px 10px;
      margin-bottom: 14px;
      color: var(--st-color-primary);
      background: var(--st-color-primary-alpha-10);
      font-size: 11px;
      letter-spacing: .3px;
    }

    .welcome-eyebrow::before {
      content: "";
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: var(--st-color-primary);
      box-shadow: 0 0 8px var(--st-color-primary);
    }

    .welcome-title {
      margin-bottom: 10px;
      color: var(--st-color-white);
      font-size: 26px;
      font-weight: 700;
      line-height: 1.25;
    }

    .welcome-title .accent {
      background: none;
      color: var(--st-color-steam-blue);
      -webkit-text-fill-color: currentColor;
    }

    .welcome-desc {
      margin-bottom: 22px;
      color: var(--st-color-text-muted);
      font-size: 13px;
      line-height: 1.6;
    }

    .welcome-actions {
      display: flex;
      align-items: center;
      gap: 14px;
    }

    .btn-login {
      height: 40px;
      border: 0;
      border-radius: 6px;
      padding: 0 24px;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      color: var(--st-color-white);
      background: var(--st-dialog-primary-bg);
      box-shadow: none;
      cursor: pointer;
      font-size: 14px;
      font-weight: 500;
    }

    .btn-login:hover {
      filter: brightness(1.1);
      transform: translateY(-1px);
      box-shadow: 0 6px 20px var(--st-color-primary-alpha-40);
    }

    .btn-login svg {
      width: 14px;
      height: 14px;
    }

    .welcome-art {
      position: relative;
      z-index: 1;
      width: 240px;
      height: 220px;
      margin: 0 auto;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .art-orbit {
      position: absolute;
      border: 1px solid var(--st-color-primary-alpha-18);
      border-radius: 50%;
    }

    .art-orbit.o1 {
      width: 220px;
      height: 220px;
      animation: ucOrbit 20s linear infinite;
    }

    .art-orbit.o2 {
      width: 160px;
      height: 160px;
      border-color: var(--st-color-gold-alpha-14);
      animation: ucOrbit 14s linear infinite reverse;
    }

    .art-orbit.o3 {
      width: 100px;
      height: 100px;
      border-color: var(--st-color-primary-alpha-28);
      animation: ucOrbit 8s linear infinite;
    }

    .art-orbit::after {
      content: "";
      position: absolute;
      top: -3.5px;
      left: 50%;
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: var(--st-color-primary);
      box-shadow: 0 0 14px var(--st-color-primary);
      transform: translateX(-50%);
    }

    .art-orbit.o2::after {
      top: -3px;
      width: 6px;
      height: 6px;
      background: var(--st-color-gold);
      box-shadow: 0 0 12px var(--st-color-gold);
    }

    .art-key {
      position: relative;
      z-index: 2;
      width: 68px;
      height: 68px;
      border: 1px solid var(--st-color-primary-alpha-45);
      border-radius: 16px;
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--st-color-primary-light);
      background: var(--st-color-primary-surface);
      box-shadow:
        0 0 36px var(--st-color-primary-alpha-35),
        inset 0 1px 0 var(--st-color-white-alpha-12);
      backdrop-filter: blur(10px);
    }

    .art-key svg {
      width: 32px;
      height: 32px;
    }

    .feature-section-title {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-bottom: 14px;
      padding-left: 4px;
    }

    .feature-section-title .label {
      width: auto;
      color: var(--st-color-text-muted);
      font-size: 13px;
      font-weight: 500;
    }

    .feature-section-title .line {
      flex: 1;
      height: 1px;
      background: var(--st-dialog-divider);
    }

    .feature-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 12px;
    }

    .feature-card {
      position: relative;
      border: 1px solid var(--st-color-white-alpha-04);
      border-radius: 8px;
      padding: 18px 20px;
      display: flex;
      align-items: flex-start;
      gap: 14px;
      background: var(--st-color-bg-card);
      overflow: hidden;
      transition: background-color .2s ease, border-color .2s ease, transform .2s ease;
    }

    .feature-card:hover {
      border-color: var(--st-color-white-alpha-08);
      background: var(--st-color-bg-card-hover-alt);
      transform: translateY(-1px);
    }

    .feature-icon {
      width: 40px;
      height: 40px;
      border: 1px solid var(--st-color-primary-alpha-20);
      border-radius: 8px;
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--st-color-primary);
      background: var(--st-color-primary-alpha-10);
      flex-shrink: 0;
    }

    .feature-icon svg {
      width: 20px;
      height: 20px;
    }

    .feature-card.gold .feature-icon {
      border-color: var(--st-color-gold-alpha-25);
      color: var(--st-color-gold);
      background: var(--st-color-gold-alpha-10);
    }

    .feature-card .feature-badge {
      position: absolute;
      top: 12px;
      right: 12px;
      border: 1px solid var(--st-color-gold-alpha-40);
      border-radius: 8px;
      padding: 2px 7px;
      color: var(--st-color-gold);
      font-size: 10px;
      letter-spacing: .3px;
    }

    .feature-info {
      flex: 1;
      min-width: 0;
    }

    .feature-name {
      margin-bottom: 4px;
      color: var(--st-color-text-primary);
      font-size: 14px;
      font-weight: 500;
    }

    .feature-info .feature-desc {
      margin: 0;
      color: var(--st-color-text-muted);
      font-size: 12px;
      line-height: 1.5;
    }

    .hero {
      position: relative;
      box-sizing: border-box;
      min-height: 140px;
      border: 1px solid var(--st-color-white-alpha-04);
      border-radius: 8px;
      padding: 20px 28px;
      margin-bottom: 20px;
      display: flex;
      align-items: center;
      overflow: visible;
      background: var(--st-color-bg-card);
    }

    .hero::after {
      content: "";
      position: absolute;
      top: 0;
      right: 0;
      width: 140px;
      height: 140px;
      border-radius: 50%;
      background: none;
      pointer-events: none;
    }

    .hero-content {
      position: relative;
      z-index: 1;
      width: 100%;
      min-width: 0;
      display: flex;
      align-items: center;
    }

    .avatar-wrap {
      position: relative;
      width: 80px;
      height: 80px;
      margin-right: 20px;
      flex-shrink: 0;
    }

    .avatar {
      width: 80px;
      height: 80px;
      border: 1px solid var(--st-color-white-alpha-08);
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--st-color-text-muted);
      background: var(--st-color-bg-card);
      overflow: hidden;
    }

    .avatar.sponsor {
      border: 2px solid transparent;
      background: var(--st-dialog-surface);
      border-color: var(--st-color-gold);
      box-shadow: none;
    }

    .avatar svg {
      width: 48px;
      height: 48px;
      opacity: .4;
    }

    .avatar img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .user-info {
      flex: 1;
      min-width: 0;
    }

    .name-row {
      min-width: 0;
      display: flex;
      align-items: flex-end;
      flex-wrap: wrap;
      gap: 6px;
      margin-bottom: 4px;
    }

    .account-profile-tip {
      width: auto;
      height: auto;
      max-width: 100%;
      flex: 0 1 auto;
      margin: 0;
      vertical-align: middle;
    }

    .account-profile-popover {
      left: 0;
      top: calc(100% + 8px);
      bottom: auto;
      width: 260px;
      max-width: min(260px, calc(100vw - 32px));
      display: grid;
      grid-template-columns: max-content minmax(0, 1fr);
      column-gap: 8px;
      row-gap: 5px;
      padding: 9px 10px;
      transform: translateY(4px);
    }

    .account-profile-tip:hover .account-profile-popover,
    .account-profile-tip:focus .account-profile-popover {
      transform: translateY(0);
    }

    :is(.account-profile-popover, .account-entitlement-popover, .key-link .source-tip-popover)::before {
      top: auto;
      bottom: 100%;
      border-width: 0 6px 6px;
      border-color: transparent transparent var(--st-dialog-border);
    }

    :is(.account-profile-popover, .account-entitlement-popover, .key-link .source-tip-popover)::after {
      top: auto;
      bottom: calc(100% - 1px);
      border-width: 0 5px 5px;
      border-color: transparent transparent var(--st-dialog-surface-raised);
    }

    .account-profile-tooltip-row {
      display: contents;
      overflow-wrap: anywhere;
    }

    .account-profile-tooltip-row > span {
      min-width: 0;
    }

    .account-profile-tooltip-row strong {
      color: var(--st-dialog-muted-color);
      font-weight: 600;
      white-space: nowrap;
    }

    .profile-id-copy {
      min-width: 0;
      margin: 0;
      padding: 0;
      border: 0;
      color: var(--st-color-text-secondary);
      background: transparent;
      font: inherit;
      font-size: 11px;
      line-height: 1.4;
      cursor: pointer;
    }

    .profile-meta-line {
      display: block;
      width: fit-content;
      margin-bottom: 3px;
    }

    .profile-joined {
      color: var(--st-color-text-muted);
      font-size: 12px;
      line-height: 1.45;
    }

    .account-level-badge {
      min-width: 0;
      min-height: 18px;
      display: inline-flex;
      align-items: center;
      color: var(--st-color-primary);
      font-size: 10px;
      font-weight: 700;
      line-height: 18px;
    }

    .account-level-badge img {
      width: auto;
      height: 18px;
      max-width: 52px;
      display: block;
      object-fit: contain;
    }

    .profile-id-copy:hover,
    .profile-id-copy:focus-visible {
      color: var(--st-color-steam-blue);
      text-decoration: underline;
    }

    .nickname {
      max-width: min(240px, 100%);
      overflow: hidden;
      color: var(--st-color-white);
      font-size: 22px;
      font-weight: 600;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .badge {
      box-sizing: border-box;
      min-height: 22px;
      max-width: 100%;
      border-radius: 11px;
      padding: 2px 10px;
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-size: 11px;
      font-weight: 500;
      line-height: 16px;
    }

    .member-chips {
      min-width: 0;
      max-width: 100%;
      display: inline-flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 6px;
    }

    .badge-label {
      min-width: 0;
      overflow-wrap: anywhere;
    }

    .badge.normal {
      border: 1px solid var(--st-color-white-alpha-12);
      color: var(--st-color-text-muted);
      background: transparent;
    }

    .badge.sponsor {
      border: 1px solid var(--st-color-gold);
      color: var(--st-color-gold);
      background: transparent;
    }

    .badge.sponsor::before {
      content: "\\25C6";
      font-size: 8px;
    }

    .badge.medal {
      border: 1px solid var(--st-color-primary-alpha-55);
      color: var(--st-color-text-secondary-alt);
      background: var(--st-color-primary-alpha-08);
    }

    .account-entitlement-tip {
      width: auto;
      height: auto;
      min-width: 0;
      flex: 0 1 auto;
      margin: 0;
      vertical-align: middle;
    }

    .account-entitlement-popover {
      width: 260px;
      max-width: min(260px, calc(100vw - 32px));
      display: grid;
      gap: 5px;
      padding: 10px 12px;
      text-align: left;
      white-space: normal;
    }

    .account-active-entitlement .account-entitlement-popover {
      left: auto;
      right: 0;
      top: calc(100% + 8px);
      bottom: auto;
    }

    .account-source-icon .account-entitlement-popover {
      left: 50%;
      right: auto;
      top: calc(100% + 8px);
      bottom: auto;
      transform: translate(-50%, 4px);
    }

    .account-entitlement-tip:hover .account-entitlement-popover,
    .account-entitlement-tip:focus .account-entitlement-popover {
      transform: translateY(0);
    }

    .account-source-icon:hover .account-entitlement-popover,
    .account-source-icon:focus .account-entitlement-popover {
      transform: translate(-50%, 0);
    }

    .account-active-entitlement .account-entitlement-popover::before,
    .key-link .source-tip-popover::before {
      left: auto;
      right: 7px;
    }

    .account-active-entitlement .account-entitlement-popover::after,
    .key-link .source-tip-popover::after {
      left: auto;
      right: 8px;
    }

    .account-source-icon .account-entitlement-popover::before,
    .account-source-icon .account-entitlement-popover::after {
      left: 50%;
      transform: translateX(-50%);
    }

    .account-entitlement-tooltip-name {
      color: var(--st-dialog-title-color);
      font-size: 13px;
      font-weight: 700;
      overflow-wrap: anywhere;
    }

    .account-entitlement-tooltip-category {
      color: var(--st-color-steam-blue);
      font-size: 12px;
    }

    .account-entitlement-tooltip-description,
    .account-entitlement-tooltip-meta {
      overflow-wrap: anywhere;
    }

    .account-entitlement-tooltip-meta {
      color: var(--st-dialog-muted-color);
    }

    .meta-row,
    .vip-meta-row,
    .sub-meta {
      color: var(--st-color-text-muted);
      font-size: 13px;
      line-height: 1.5;
    }

    .vip-meta-row {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 10px;
      margin-bottom: 4px;
      color: var(--st-color-gold);
      font-size: 12px;
    }

    .vip-remaining {
      color: var(--st-color-text-muted);
    }

    .meta-row {
      display: flex;
      align-items: center;
      gap: 6px;
      font-family: "SF Mono", Consolas, monospace;
      margin-bottom: 4px;
    }

    .entitlement-sources {
      min-width: 0;
      min-height: 34px;
      margin: 4px 0 2px;
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 6px;
    }

    .account-source-icon {
      width: 34px;
      height: 34px;
      flex: 0 0 34px;
    }

    .entitlement-source-mark {
      box-sizing: border-box;
      width: 32px;
      height: 32px;
      border: 1px solid var(--st-color-white-alpha-08);
      border-radius: 5px;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      color: var(--st-color-text-secondary-alt);
      background: var(--st-color-white-alpha-04);
      font-size: 9px;
      font-weight: 700;
      line-height: 1;
    }

    .entitlement-source-mark img {
      width: 28px;
      height: 28px;
      display: block;
      object-fit: contain;
    }

    .account-source-icon.active .entitlement-source-mark {
      border-color: var(--st-color-gold);
      background: var(--st-color-gold-alpha-10);
      box-shadow: 0 0 0 1px var(--st-color-gold-alpha-18);
    }

    .account-source-icon.account-source-medal .entitlement-source-mark,
    .account-source-icon.account-source-medal.active .entitlement-source-mark,
    .account-source-icon.account-source-vip .entitlement-source-mark,
    .account-source-icon.account-source-vip.active .entitlement-source-mark {
      border: 0;
      border-radius: 0;
      background: transparent;
      box-shadow: none;
    }

    .account-avatar-entitlement {
      position: absolute;
      right: -6px;
      bottom: -6px;
      z-index: 4;
      width: 40px;
      height: 40px;
      flex: 0 0 40px;
    }

    .account-avatar-entitlement .entitlement-source-mark,
    .account-avatar-entitlement.account-source-medal .entitlement-source-mark {
      width: 38px;
      height: 38px;
      border: 2px solid var(--st-color-surface-hero);
      border-radius: 50%;
      background: var(--st-color-surface-hero);
      box-shadow: 0 3px 10px var(--st-color-black-alpha-38);
    }

    .account-avatar-entitlement.account-source-vip .entitlement-source-mark {
      border: 0;
      border-radius: 0;
      background: transparent;
      box-shadow: none;
    }

    .account-avatar-entitlement .entitlement-source-mark img {
      width: 32px;
      height: 32px;
    }

    .account-avatar-entitlement .account-entitlement-popover {
      left: 0;
      transform: translateY(4px);
    }

    .account-avatar-entitlement:hover .account-entitlement-popover,
    .account-avatar-entitlement:focus .account-entitlement-popover {
      transform: translateY(0);
    }

    .account-avatar-entitlement .account-entitlement-popover::before,
    .account-avatar-entitlement .account-entitlement-popover::after {
      transform: none;
    }

    .account-avatar-entitlement .account-entitlement-popover::before {
      left: 10px;
    }

    .account-avatar-entitlement .account-entitlement-popover::after {
      left: 11px;
    }

    .meta-copy {
      min-width: 0;
      border: 0;
      padding: 0;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      color: inherit;
      background: transparent;
      cursor: pointer;
      font: inherit;
    }

    .meta-copy svg {
      width: 14px;
      height: 14px;
      opacity: 0;
      transition: opacity .2s ease, color .2s ease;
    }

    .meta-copy:hover svg,
    .meta-copy:focus svg {
      opacity: .7;
      color: var(--st-color-primary);
    }

    .sub-meta {
      font-size: 12px;
      font-family: inherit;
    }

    .hero-actions {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .icon-btn {
      width: 34px;
      height: 34px;
      border: 1px solid var(--st-color-white-alpha-06);
      border-radius: 50%;
      padding: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--st-color-text-muted);
      background: var(--st-color-white-alpha-04);
      cursor: pointer;
      transition: background-color .2s ease, border-color .2s ease, color .2s ease;
    }

    .icon-btn:hover {
      border-color: var(--st-color-primary-alpha-30);
      color: var(--st-color-primary);
      background: var(--st-color-primary-alpha-10);
    }

    .icon-btn:disabled {
      cursor: default;
      opacity: .72;
    }

    .icon-btn.refresh:hover svg {
      transform: rotate(180deg);
    }

    .icon-btn.refresh.busy svg {
      animation: ucRefreshSpin .9s linear infinite;
    }

    .icon-btn svg {
      width: 16px;
      height: 16px;
      transition: transform .4s ease;
    }

    .action-menu-wrap {
      position: relative;
      display: flex;
    }

    .icon-btn[aria-expanded="true"] {
      border-color: var(--st-color-primary-alpha-30);
      color: var(--st-color-primary);
      background: var(--st-color-primary-alpha-10);
    }

    .account-menu {
      position: absolute;
      top: calc(100% + 8px);
      right: 0;
      z-index: 20;
      min-width: 112px;
      border: 1px solid var(--st-color-white-alpha-08);
      border-radius: 6px;
      padding: 6px;
      display: none;
      background: var(--st-color-bg-input);
      box-shadow: 0 12px 30px var(--st-color-black-alpha-38);
    }

    .action-menu-wrap.open .account-menu {
      display: grid;
      gap: 2px;
    }

    .account-menu::before {
      content: "";
      position: absolute;
      top: -5px;
      right: 12px;
      width: 8px;
      height: 8px;
      border-left: 1px solid var(--st-color-white-alpha-08);
      border-top: 1px solid var(--st-color-white-alpha-08);
      background: var(--st-color-bg-input);
      transform: rotate(45deg);
    }

    .account-menu button {
      position: relative;
      z-index: 1;
      height: 30px;
      border: 0;
      border-radius: 4px;
      padding: 0 10px;
      color: var(--st-color-text-secondary);
      background: transparent;
      cursor: pointer;
      font: inherit;
      font-size: 12px;
      text-align: left;
      white-space: nowrap;
    }

    .account-menu button:hover {
      color: var(--st-color-white);
      background: var(--st-color-primary-alpha-10);
    }

    .account-menu button.danger {
      color: var(--st-color-danger-soft-text);
    }

    .account-menu button.danger:hover {
      background: var(--st-color-danger-alpha-14);
    }

    .account-entitlements-panel {
      position: absolute;
      top: calc(100% + 8px);
      right: 0;
      z-index: 25;
      width: 420px;
      max-width: min(420px, calc(100vw - 32px));
      border: 1px solid var(--st-color-white-alpha-08);
      border-radius: 6px;
      background: var(--st-color-bg-input);
      box-shadow: 0 16px 36px var(--st-color-black-alpha-38);
    }

    .account-entitlements-panel::before {
      content: "";
      position: absolute;
      top: -5px;
      right: 12px;
      width: 8px;
      height: 8px;
      border-left: 1px solid var(--st-color-white-alpha-08);
      border-top: 1px solid var(--st-color-white-alpha-08);
      background: var(--st-color-bg-input);
      transform: rotate(45deg);
    }

    .account-entitlements-panel-header {
      min-height: 42px;
      border-bottom: 1px solid var(--st-color-white-alpha-06);
      padding: 0 8px 0 12px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      color: var(--st-color-white);
      font-size: 13px;
    }

    .account-entitlements-panel-header button {
      width: 28px;
      height: 28px;
      border: 0;
      border-radius: 4px;
      padding: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--st-color-text-muted);
      background: transparent;
      cursor: pointer;
    }

    .account-entitlements-panel-header button:hover,
    .account-entitlements-panel-header button:focus-visible {
      color: var(--st-color-white);
      background: var(--st-color-white-alpha-06);
    }

    .account-entitlements-panel-header svg {
      width: 15px;
      height: 15px;
    }

    .account-entitlement-panel-list {
      min-height: 98px;
      margin: 0;
      padding: 16px;
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(64px, 1fr));
      align-items: start;
      gap: 16px 12px;
    }

    .account-entitlement-gallery-item {
      min-width: 0;
      display: grid;
      justify-items: center;
      gap: 8px;
    }

    .account-entitlement-panel-icon {
      width: 58px;
      height: 58px;
      flex: 0 0 58px;
    }

    .account-entitlement-panel-icon .entitlement-source-mark {
      width: 56px;
      height: 56px;
      border-radius: 7px;
    }

    .account-entitlement-panel-icon .entitlement-source-mark img {
      width: 50px;
      height: 50px;
    }

    .account-entitlement-gallery-name {
      max-width: 100%;
      color: var(--st-color-text-secondary-alt);
      font-size: 11px;
      line-height: 1.4;
      text-align: center;
      overflow-wrap: anywhere;
    }

    .account-entitlements-empty {
      padding: 18px 12px;
      color: var(--st-color-text-muted);
      font-size: 12px;
      text-align: center;
    }

    .usage-card {
      border: 1px solid var(--st-color-white-alpha-04);
      border-radius: 8px;
      margin: 0 8px;
      background: var(--st-color-bg-card);
      overflow: hidden;
    }

    .usage-header {
      border-bottom: 1px solid var(--st-color-white-alpha-04);
      padding: 16px 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }

    .usage-title {
      color: var(--st-color-white);
      font-size: 15px;
      font-weight: 600;
    }

    .key-link {
      flex: none;
      margin: 0;
      width: 28px;
      height: 28px;
      border: 0;
      border-radius: 50%;
      padding: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--st-color-gold);
      background: transparent;
      cursor: pointer;
    }

    .key-link:is(:hover, :focus-visible) {
      background: var(--st-color-gold-alpha-10);
    }

    .key-link svg {
      width: 16px;
      height: 16px;
    }

    .key-link .source-tip-popover {
      top: calc(100% + 8px);
      bottom: auto;
      left: auto;
      right: 0;
      width: max-content;
      padding: 5px 10px;
      overflow-wrap: anywhere;
    }

    .usage-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
    }

    .usage-cell {
      border: 0;
      border-right: 1px solid var(--st-color-white-alpha-05);
      padding: 22px 20px 20px;
      position: relative;
      color: inherit;
      background: transparent;
      cursor: pointer;
      text-align: left;
      text-decoration: none;
      font: inherit;
      transition: background-color .2s ease;
    }

    .usage-cell:last-child {
      border-right: none;
    }

    .usage-cell:hover {
      background: var(--st-color-white-alpha-02);
    }

    .cell-header {
      display: flex;
      align-items: center;
      gap: 6px;
      margin-bottom: 14px;
      color: var(--st-color-text-muted);
      font-size: 12px;
    }

    .cell-header svg {
      width: 14px;
      height: 14px;
    }

    .main-value {
      margin-bottom: 10px;
      display: flex;
      align-items: baseline;
      gap: 4px;
      color: var(--st-color-white);
      font-size: 28px;
      font-weight: 700;
      line-height: 1;
      font-variant-numeric: tabular-nums;
    }

    .main-value .unit {
      color: var(--st-color-text-muted);
      font-size: 13px;
      font-weight: 400;
    }

    .main-value .denom {
      margin-left: 2px;
      color: var(--st-color-text-muted);
      font-size: 14px;
      font-weight: 500;
    }

    .main-value .infinity {
      color: var(--st-color-gold);
      font-size: 24px;
      font-weight: 400;
    }

    .main-value .quota-unavailable {
      color: var(--st-color-text-muted);
      font-size: 14px;
      font-weight: 500;
      line-height: 1.4;
    }

    .stat-bar {
      height: 3px;
      border-radius: 2px;
      margin-bottom: 8px;
      background: var(--st-color-white-alpha-05);
      overflow: hidden;
    }

    .stat-bar-fill {
      height: 100%;
      border-radius: 2px;
      background: var(--st-color-primary);
    }

    .stat-bar-fill.warn {
      background: var(--st-color-gold);
    }

    .stat-bar-fill.gold {
      width: 100% !important;
      background: var(--st-color-gold);
    }

    .stat-bar.dashed {
      height: 1px;
      border-top: 1px dashed var(--st-color-white-alpha-12);
      background: transparent;
    }

    .stat-bar.dashed .stat-bar-fill {
      display: none;
    }

    .status-wrap {
      margin-top: 4px;
      margin-bottom: 14px;
    }

    .cell-footer {
      min-height: 16px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      color: var(--st-color-text-muted);
      font-size: 11px;
    }

    .cell-footer .arrow {
      color: var(--st-color-text-muted);
      opacity: .5;
    }

    .usage-cell:hover .cell-footer .arrow {
      opacity: 1;
      color: var(--st-color-primary);
    }

    .status-pill {
      height: 20px;
      border-radius: 10px;
      padding: 0 10px;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      font-size: 11px;
    }

    .status-pill.enabled {
      border: 1px solid var(--st-color-success-alpha-30);
      color: var(--st-color-success-soft);
      background: var(--st-color-success-alpha-12);
    }

    .status-pill.enabled::before {
      content: "";
      width: 5px;
      height: 5px;
      border-radius: 50%;
      background: var(--st-color-success-soft);
      box-shadow: 0 0 6px var(--st-color-success-soft);
    }

    .status-pill.disabled {
      border: 1px solid var(--st-color-white-alpha-08);
      color: var(--st-color-text-faint);
      background: var(--st-color-white-alpha-04);
    }

    .unlock-link {
      color: var(--st-color-gold);
      font-size: 11px;
    }

    .usage-cell.locked .main-value-area {
      opacity: .55;
      transition: opacity .2s ease;
    }

    .usage-cell.locked:hover .main-value-area {
      opacity: 1;
    }

    @media (max-width: 820px) {
      .welcome-hero {
        grid-template-columns: minmax(0, 1fr);
      }

      .welcome-art {
        display: none;
      }

      .feature-grid,
      .usage-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }

    @media (max-width: 640px) {
      .hero {
        height: auto;
        min-height: 140px;
        padding: 20px;
      }

      .hero-content {
        flex-wrap: wrap;
        gap: 16px;
      }

      .hero-actions {
        width: 100%;
        justify-content: flex-start;
      }

      .account-entitlements-panel {
        left: 0;
        right: auto;
      }

      .account-entitlements-panel::before {
        left: 12px;
        right: auto;
      }

      .feature-grid,
      .usage-grid {
        grid-template-columns: minmax(0, 1fr);
      }

      .usage-cell {
        border-right: 0;
        border-bottom: 1px solid var(--st-color-white-alpha-05);
      }

      .usage-cell:last-child {
        border-bottom: 0;
      }
    }

    @container settings-center (max-width: 420px) {
      .account-profile-tip { --account-tip-anchor: 50%; }
      .account-avatar-entitlement { --account-tip-anchor: 25%; }

      :is(.account-profile-tip, .account-avatar-entitlement) .source-tip-popover {
        left: 12px;
        max-width: calc(100cqi - 64px);
        translate: calc(0% - var(--account-tip-anchor)) 0;
      }
      .account-avatar-entitlement .source-tip-popover { left: 50%; }

      :is(.account-profile-tip, .account-avatar-entitlement) .source-tip-popover::before,
      :is(.account-profile-tip, .account-avatar-entitlement) .source-tip-popover::after {
        left: var(--account-tip-anchor);
        transform: translateX(-50%);
      }
    }
  `;

  // 设备页复用设置中心按钮、字段及原生模态。账号内容在独立窗口和设置侧栏中都有可能变窄
  function deviceStyle() {
    const css = root.STComponents.css;
    return css.compose(
      css.button(".v2-account .db-primary", { variant: "primary" }),
      css.button(":is(.v2-account, .db-dialog) .db-secondary", { variant: "secondary" }),
      css.button(":is(.db-link, .db-copy, .db-nav, .db-exit, .db-tab)", { variant: "ghost", density: "compact" }),
      css.field(".db-select", { density: "compact" }),
      `
      .v2-account, .db-dialog, .db-ways {
        --db-line: var(--st-color-border-light);
        --db-ink: var(--st-color-text-primary);
        --db-muted: var(--st-color-text-muted);
        --db-blue: var(--st-color-steam-blue);
        --db-accent: color-mix(in srgb, var(--st-color-gold) 48%, var(--db-ink));
        --db-soft: color-mix(in srgb, var(--db-blue) 9%, transparent);
        color: var(--db-ink);
        overflow-wrap: anywhere;
        font-variant-numeric: tabular-nums;
      }
      .v2-account {
        container: db-account / inline-size;
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 16px;
        margin: 0 8px;
      }
      .db-section {
        background: var(--st-color-bg-card);
        border: 1px solid var(--db-line);
        padding: 20px 24px;
        border-radius: var(--st-dialog-radius);
        min-width: 0;
      }
      .db-section h2, .db-dialog h3 { margin: 0; color: var(--db-ink); font-size: 15px; font-weight: 600; }
      .db-dialog h3 { font-size: 14px; margin-bottom: 6px; }
      .db-line, .db-buttons, .db-name, .db-meta, .db-caption, .db-toolbar, .db-toolbar label, .db-tabs, .db-perk,
      .db-badges, .db-badges > span { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
      .db-meta, .db-expiry, .db-caption, .db-growth small, .db-ways p, .db-message, .db-total span {
        color: var(--db-muted); font-size: 13px; line-height: 1.55;
      }
      .db-icon {
        width: 16px; height: 16px; flex: none; display: inline-block; background: currentColor;
        mask-position: center; mask-size: contain; mask-repeat: no-repeat;
      }
      .v2-account button, .db-dialog .db-link, .db-tab {
        display: inline-flex; align-items: center; justify-content: center; gap: 6px;
        max-width: 100%; white-space: normal; line-height: 1.35; height: auto; min-height: var(--st-control-height-compact);
      }
      .v2-account .db-secondary, .v2-account .db-primary { min-height: var(--st-control-height-regular); padding-inline: 14px; }
      .v2-account .db-link, .db-dialog .db-link { color: var(--db-blue); font-size: 13px; padding: 4px; }
      .db-identity { display: grid; gap: 16px; grid-template-columns: auto minmax(0,1fr) auto; align-items: center; }
      .db-avatar {
        display: grid; place-items: center; width: 64px; height: 64px; border-radius: 50%;
        background: var(--db-soft); color: var(--db-blue); font-size: 26px; font-weight: 600; overflow: hidden;
      }
      .db-avatar img { width: 100%; height: 100%; object-fit: cover; }
      .db-name strong { font-size: 21px; font-weight: 600; line-height: 1.4; }
      .db-meta { margin-top: 2px; gap: 12px; font-size: 12px; }
      .db-meta span:not(.db-icon) { border-inline-start: 1px solid var(--st-color-border-normal); padding-inline-start: 12px; }
      .v2-account .db-copy { padding: 0; color: inherit; font-weight: 400; font-size: 13px; min-height: 24px; }
      .db-copy .db-icon { width: 14px; height: 14px; }
      .db-badges { gap: 6px; }
      .db-badges > span { gap: 4px; padding: 3px 8px; font-size: 12px; font-weight: 600; line-height: 1.5; border-radius: var(--st-control-radius); }
      .db-buff { background: color-mix(in srgb, var(--st-color-gold) 14%, transparent); color: var(--db-accent); }
      .db-ordinary { background: var(--st-color-surface-subtle); color: var(--st-color-text-secondary); }
      .db-tier { background: var(--db-soft); color: var(--db-blue); }
      .db-state { display: grid; gap: 6px; text-align: end; font-size: 14px; max-width: 260px; }
      .db-growth { margin-top: 18px; font-size: 14px; }
      .db-growth b { color: var(--db-blue); font-size: 16px; }
      .db-growth .db-link, .db-buttons .db-link:last-child, .db-exit { margin-inline-start: auto; }
      .db-bar { width: 100%; border: 0; appearance: none; height: 6px; display: block; margin: 8px 0; }
      .db-bar, .db-bar::-webkit-progress-bar { background: var(--st-color-surface-control); border-radius: var(--st-control-radius); }
      .db-bar::-webkit-progress-value { background: var(--st-color-primary); border-radius: var(--st-control-radius); }
      .db-buttons { margin-top: 18px; border-top: 1px solid var(--db-line); padding-top: 16px; gap: 8px 12px; }
      .db-buttons:first-child { margin-top: 0; padding-top: 0; border-top: 0; }
      .db-grid { display: grid; grid-template-columns: repeat(4,minmax(0,1fr)); margin-top: 20px; }
      .db-cell { padding: 0 20px; font-size: 13px; color: var(--st-color-text-secondary); }
      .db-cell:first-child { padding-inline-start: 0; }
      .db-cell:last-child { padding-inline-end: 0; }
      .db-cell + .db-cell { border-inline-start: 1px solid var(--db-line); }
      .db-cell .db-icon, .db-nav .db-icon:first-child { color: var(--db-blue); }
      .db-total { margin: 8px 0; font-size: 14px; color: var(--db-muted); }
      .db-total + small a.db-link { font-size: inherit; padding: 0; color: var(--db-blue); }
      .db-total strong { font-size: 22px; color: var(--db-ink); font-weight: 600; }
      .db-cell .db-bar { margin: 10px 0 0; height: 5px; }
      .db-warning, .db-cell small { display: block; margin-top: 6px; font-size: 12px; }
      .db-warning { color: var(--db-accent); }
      .db-options {
        display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 10px 40px;
        margin-top: 18px; padding-top: 16px; border-top: 1px solid var(--db-line);
      }
      .db-quota .db-options { grid-template-columns: repeat(3,minmax(0,1fr)); gap: 10px 28px; }
      .db-option, .db-status {
        display: flex; gap: 4px 8px; align-items: center; justify-content: space-between;
        flex-wrap: wrap; font-size: 13px; line-height: 1.55; overflow-wrap: anywhere;
      }
      .db-status { display: inline-flex; gap: 5px; }
      .v2-account .db-lock { color: var(--db-muted); padding: 2px 0; min-height: 24px; }
      .v2-account .db-lock:hover, .v2-account .db-lock:focus-visible { color: var(--db-blue); }
      .db-option .db-icon, .db-total .db-lock .db-icon { color: inherit; width: 15px; height: 15px; }
      .db-quota { container: db-quota / inline-size; }
      .db-quota-head { column-gap: 12px; }
      .db-quota-head .db-link { margin-inline-start: auto; }
      .db-compact { border-top: 1px solid var(--db-line); margin-top: 16px; padding-top: 16px; }
      .db-compact .db-quota-head h3 { margin: 0; }
      .db-updated, .db-quota small { color: var(--db-muted); font-size: 12px; }
      .db-limit:not(:empty) {
        margin-top: 12px; padding: 10px 12px; border-radius: var(--st-control-radius);
        color: var(--st-color-danger-text); background: color-mix(in srgb, var(--st-color-danger) 8%,transparent);
        font-size: 13px; line-height: 1.5;
      }
      .db-meter-body { grid-template-columns: repeat(2,minmax(0,1fr)); margin-top: 14px; }
      .db-meter-body:empty { display: none; }
      .db-meter-body .db-line { justify-content: space-between; }
      .db-meter-body .db-left { font-size: 12px; color: var(--db-blue); }
      .db-meter-body .db-near .db-left { color: color-mix(in srgb,var(--st-color-warning) 65%,var(--db-ink)); }
      .db-meter-body .db-spent :is(.db-left,.db-over) { color: var(--st-color-danger-text); }
      .db-meter-body .db-near .db-bar::-webkit-progress-value { background: var(--st-color-warning); }
      .db-meter-body .db-spent .db-bar::-webkit-progress-value { background: var(--st-color-danger); }
      .db-compact .db-total strong { font-size: 18px; }
      @container db-quota (max-width: 470px) {
        .db-quota .db-meter-body { grid-template-columns: minmax(0,1fr); gap: 16px; }
        .db-meter-body .db-cell { display: block; padding: 0; border: none; }
        .db-meter-body .db-total { margin: 6px 0; }
        .db-quota-head { gap: 4px 12px; }
        .db-updated { order: 3; flex-basis: 100%; }
      }
      .db-section:has(.db-manage) { padding-block: 14px; }
      .v2-account .db-exit { color: var(--st-color-danger-text); padding: 4px; }
      .db-links { display: grid; grid-template-columns: repeat(4,minmax(0,1fr)); gap: 8px; margin-top: 10px; }
      .v2-account .db-nav { justify-content: flex-start; font-size: 13px; padding: 6px 8px; }
      .db-nav .db-icon:last-child { width: 13px; height: 13px; color: var(--db-muted); }
      @container db-account (480px < width <= 720px) {
        .db-features .db-grid { grid-template-columns: repeat(2,minmax(0,1fr)); row-gap: 16px; }
        .db-features .db-cell:nth-child(odd) { padding-inline-start: 0; border: none; }
        .db-features .db-cell:nth-child(even) { padding-inline-end: 0; }
      }
      @container db-account (max-width: 650px) {
        .db-section { padding: 16px; }
        .db-links { grid-template-columns: repeat(2,minmax(0,1fr)); }
        .db-cell { padding-inline: 12px; }
        .db-identity { grid-template-columns: auto 1fr; gap: 10px 14px; }
        .db-state { grid-column: 1/-1; display: flex; flex-wrap: wrap; text-align: start; max-width: none; gap: 4px 12px; }
      }
      @container db-account (max-width: 590px) {
        .db-options, .db-quota .db-options { grid-template-columns: minmax(0,1fr); gap: 8px; }
      }
      @container db-account (max-width: 480px) {
        .db-avatar { width: 48px; height: 48px; font-size: 20px; }
        .db-grid { grid-template-columns: minmax(0,1fr); margin-top: 12px; gap: 16px; }
        .db-cell { padding: 0; display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 6px; }
        .db-cell + .db-cell { border: 0; }
        .db-total, .db-cell .db-bar { margin: 0; }
        .db-total strong { font-size: 17px; }
        .db-cell .db-bar, .db-cell small { grid-column: 1/-1; }
        .db-buttons > button { flex: 1 1 40%; }
        .db-links { grid-template-columns: repeat(auto-fit,minmax(min(118px,100%),1fr)); }
        .v2-account .db-nav { padding-inline: 0; }
      }
      .settings-native-layer .settings-dialog.db-dialog { width: min(724px,100%); }
      .settings-native-layer .db-dialog .settings-dialog-message { padding: 0 24px 20px; color: var(--db-ink); }
      .db-dialog .db-tabs { gap: 20px; border-bottom: 1px solid var(--db-line); padding-top: 4px; }
      .db-dialog .db-tabs[hidden], .db-dialog .db-secondary[hidden], .db-message:empty { display: none; }
      .db-dialog .db-tab { border: 0; border-bottom: 2px solid transparent; color: var(--db-muted); font-size: 14px; min-height: 42px; border-radius: 0; padding: 4px 2px; }
      .db-dialog .db-tab[aria-pressed=true] { color: var(--db-blue); border-bottom-color: currentColor; font-weight: 600; }
      .db-dialog .db-tab:hover { color: var(--db-ink); }
      .db-dialog .db-caption { gap: 8px 12px; padding: 16px 0; }
      .db-caption > span:nth-child(3) { margin-inline-start: auto; }
      .db-perks { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 28px; }
      .db-perk { justify-content: space-between; padding: 9px 0; color: var(--st-color-text-secondary); font-size: 13px; line-height: 1.5; }
      .db-perk + .db-perk { border-top: 1px solid var(--db-line); }
      .db-perk strong { color: var(--db-ink); font-weight: 500; }
      .db-yes { color: color-mix(in srgb,var(--st-color-success) 70%,var(--db-ink)); }
      .db-dialog .db-no, .db-muted { color: var(--db-muted); }
      .db-others, .db-message:not(:empty) { margin-block: 14px; }
      .db-dialog .db-toolbar { justify-content: space-between; padding: 14px 0; color: var(--st-color-text-secondary); font-size: 13px; }
      .db-toolbar label { cursor: pointer; max-width: 100%; }
      .db-toolbar input { accent-color: var(--st-color-primary); margin: 0; }
      .db-toolbar .db-select { width: auto; min-width: 128px; max-width: 100%; }
      .db-table { border-spacing: 0; border-collapse: separate; table-layout: fixed; width: 100%; font-size: 13px; line-height: 1.4; }
      .db-table :is(th, td) { padding: 8px; text-align: center; font-weight: 400; border-bottom: 1px solid var(--db-line); }
      .db-table th:first-child { text-align: start; width: 26%; }
      .db-table thead th { position: sticky; top: 0; color: var(--db-ink); background: var(--st-color-bg-card); font-weight: 600; }
      .db-table tr > :nth-child(3) { background-color: var(--db-soft); }
      .db-table thead th:nth-child(3) { color: var(--db-blue); background-color: color-mix(in srgb, var(--db-blue) 10%, var(--st-color-bg-card)); }
      .db-table small { font-weight: 400; margin-inline-start: 4px; font-size: 12px; }
      .db-ways .db-line { justify-content: space-between; }
      .db-ways p { margin: 16px 0 0; }
      @media (max-width: 610px) {
        .settings-native-layer .db-dialog .settings-dialog-message { padding-inline: 12px; }
        .db-perks { grid-template-columns: minmax(0,1fr); gap: 18px; }
        .db-table :is(th,td) { font-size: 12px; padding: 8px 3px; }
        .db-table small { display: block; margin: 2px 0 0; }
        .db-caption > span:nth-child(3) { margin: 0; }
      }
      @media (prefers-reduced-motion: reduce) {
        .v2-account button, .db-dialog button, .db-dialog select { transition: none; }
      }
      `
    );
  }

  function css() {
    return STYLE + BENEFITS_STYLE + deviceStyle();
  }

  const BENEFITS_STYLE = `
    .account-benefits-slot {
      container: account-benefits / inline-size;
      margin: 20px 8px 0;
      min-width: 0;
    }
    .account-benefits {
      --benefit-head: color-mix(in srgb, var(--st-dialog-surface) 92%, var(--st-color-steam-blue));
      color: var(--st-color-text-primary);
      font-size: 14px;
      text-align: start;
    }
    .account-benefits [hidden] { display: none; }
    .benefit-hero {
      position: relative;
      display: flex;
      align-items: center;
      min-height: 136px;
      overflow: hidden;
      border-radius: 10px;
      background: color-mix(in srgb, var(--st-color-surface-header-accent) 54%, var(--st-color-surface-deep));
      color: var(--st-dialog-primary-color);
    }
    .benefit-hero > div { width: 63%; padding: 20px 0 20px 27px; }
    .benefit-hero h2 { margin: 0; color: inherit; font-size: 24px; line-height: 1.25; }
    .benefit-hero p { margin: 6px 0 9px; font-size: 13px; line-height: 1.6; opacity: .89; }
    .benefit-hero img {
      position: absolute;
      inset: 6% 3% 6% auto;
      width: 31%;
      height: 88%;
      object-fit: contain;
      pointer-events: none;
    }
    .benefit-more {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 3px 0;
      border: 0;
      background: transparent;
      font: inherit;
      font-size: 12px;
      cursor: pointer;
      color: var(--st-color-warning-hover-text);
      font-weight: 600;
    }
    .benefit-more:hover, .creator-email:hover { text-decoration: underline; text-underline-offset: 3px; }
    .benefit-icon {
      display: inline-block;
      width: 1.2em;
      height: 1.2em;
      flex: none;
      background: currentColor;
      mask: var(--benefit-icon) center / contain no-repeat;
    }
    .benefit-icon.icon-coins { --benefit-icon: url("../images/tabler/coins.svg"); }
    .benefit-icon.icon-heart { --benefit-icon: url("../images/tabler/heart.svg"); }
    .benefit-icon.icon-key { --benefit-icon: url("../images/tabler/key.svg"); }
    .benefit-icon.icon-speakerphone { --benefit-icon: url("../images/tabler/speakerphone.svg"); }
    .benefit-icon.icon-copy { --benefit-icon: url("../images/tabler/copy.svg"); }
    .benefit-icon.icon-article { --benefit-icon: url("../images/tabler/article.svg"); }
    .benefit-icon.icon-video { --benefit-icon: url("../images/tabler/video.svg"); }
    .benefit-icon.icon-mail-forward { --benefit-icon: url("../images/tabler/mail-forward.svg"); }
    .benefit-icon.icon-chevron-right { --benefit-icon: url("../images/tabler/chevron-right.svg"); }
    .benefit-icon.icon-arrow-up-right { --benefit-icon: url("../images/tabler/arrow-up-right.svg"); }
    .benefit-toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; padding: 14px 2px; }
    .benefit-count, .benefit-legend, .benefit-disclaimer { font-size: 12px; color: var(--st-color-text-muted); }
    .benefit-legend { font-size: 11px; }
    .benefit-difference { display: inline-flex; align-items: center; gap: 6px; margin-inline-start: auto; min-height: 26px; font-size: 12px; cursor: pointer; }
    .benefit-difference input { width: 15px; height: 15px; margin: 0; accent-color: var(--st-color-primary); }
    /* 让绝对定位的读屏文字留在表格内，避免撑高设置中心的外层页面 */
    .benefit-frame { position: relative; overflow: clip; border: 1px solid var(--st-color-border-light); border-radius: 14px; background: var(--st-dialog-surface); }
    .benefit-table { width: 100%; table-layout: fixed; border-spacing: 0; border-collapse: separate; font-variant-numeric: tabular-nums; }
    .benefit-group-col { width: 13%; }
    .benefit-feature-col { width: 32%; }
    .benefit-table :is(th, td) {
      padding: 7px 10px;
      border: 0;
      border-inline-end: 1px solid var(--st-color-border-light);
      background: var(--st-dialog-surface);
      line-height: 1.5;
      text-align: center;
      vertical-align: middle;
      overflow-wrap: anywhere;
    }
    .benefit-table tr > :last-child { border-inline-end: 0; }
    .benefit-table thead th {
      position: sticky;
      top: calc(0px - var(--settings-content-top));
      z-index: 2;
      height: 80px;
      background: var(--benefit-head);
      border-block-end: 1px solid var(--st-color-border-normal);
    }
    .benefit-tier-level, .benefit-qualifier { display: block; font-size: 12px; font-weight: 400; }
    .benefit-tier-level, .benefit-mark, .benefit-unavailable { color: var(--st-color-text-muted); }
    .benefit-tier-name { display: block; margin-top: 4px; font-size: 24px; line-height: 1.3; text-wrap: balance; }
    .benefit-tier-1 .benefit-tier-level { color: var(--st-color-steam-blue); }
    .benefit-tier-2 .benefit-tier-level { color: var(--st-color-gold); }
    .benefit-current {
      display: none;
      font-size: 10px;
      line-height: 17px;
      font-weight: 600;
      margin-inline-start: 4px;
      padding: 0 4px;
      border-radius: 4px;
      color: var(--st-color-steam-blue);
      background: var(--st-dialog-surface);
    }
    .benefit-tier-2 .benefit-current {
      color: var(--st-color-gold);
      background: color-mix(in srgb, var(--st-color-warning-hover-text) 18%, var(--st-dialog-surface));
    }
    .account-benefits-slot[data-vip="0"] .benefit-tier-0 .benefit-current,
    .account-benefits-slot[data-vip="1"] .benefit-tier-1 .benefit-current,
    .account-benefits-slot[data-vip="2"] .benefit-tier-2 .benefit-current { display: inline-block; }
    .benefit-table tbody tr > * { height: 43px; border-top: 1px solid var(--st-color-border-light); }
    .benefit-table tbody + tbody tr:first-of-type > * { border-top-color: var(--st-color-border-normal); }
    .benefit-table .benefit-feature, .benefit-table thead th:nth-child(2), .benefit-upcoming td {
      padding-inline-start: 16px;
      text-align: start;
    }
    .benefit-feature { font-weight: 400; }
    .benefit-group { font-size: 13px; font-weight: 650; }
    .benefit-table .benefit-features tr:hover :is(.benefit-feature, td) { background: var(--st-color-surface-subtle); }
    .benefit-table .benefit-access tr > * {
      height: auto;
      padding: 6px 6px 12px;
      background: var(--benefit-head);
      border-top: 0;
    }
    .benefit-table .benefit-access tr > th { padding-inline-start: 22px; text-align: start; }
    .benefit-access th span, .benefit-basic {
      display: inline-flex;
      align-items: center;
      min-height: 32px;
      gap: 6px;
      color: var(--st-color-text-secondary);
      font-size: 13px;
      font-weight: 500;
    }
    .benefit-access :is(a, button) {
      display: flex;
      align-items: center;
      justify-content: center;
      margin-inline: auto;
      gap: 5px;
      font: inherit;
      font-size: 13px;
      font-weight: 600;
      line-height: 1.35;
      text-decoration: none;
      cursor: pointer;
      border: 0;
      width: min(116px, 100%);
      box-sizing: border-box;
      min-height: 32px;
      border-radius: 6px;
      padding: 6px;
      color: var(--st-dialog-primary-color);
      background: var(--st-color-primary);
    }
    .benefit-access a[data-benefit-link="donate"] {
      color: var(--st-color-gold-contrast);
      background: var(--st-color-warning-hover-text);
      border: 1px solid var(--st-color-gold-alpha-36);
      padding-block: 5px;
    }
    .benefit-access :is(a, button):hover { filter: brightness(.93); }
    .benefit-mark { font-size: 17px; }
    .benefit-amount { font-weight: 600; }
    .benefit-upcoming td, .benefit-unavailable { font-size: 13px; color: var(--st-color-text-muted); }
    .benefit-table tbody:last-child th:first-child { border-end-start-radius: 13px; }
    .benefit-table tbody:last-child tr:last-child td:last-child { border-end-end-radius: 13px; }
    .benefit-disclaimer { margin: 10px 2px 0; font-size: 11px; line-height: 1.6; }
    .benefit-sr { position: absolute; width: 1px; height: 1px; clip-path: inset(50%); overflow: hidden; white-space: nowrap; }
    .account-benefits :is(button, a, input):focus-visible,
    :is(.benefit-creator, .benefit-ways) :is(button, a, [role="tabpanel"]):focus-visible {
      outline: 2px solid var(--st-color-steam-blue);
      outline-offset: 2px;
    }
    .benefit-hero button:focus-visible { outline-color: var(--st-color-warning-hover-text); }
    @container account-benefits (max-width: 655px) {
      .benefit-hero { min-height: 120px; }
      .benefit-hero > div { padding-inline-start: 18px; }
      /* 窄屏的类别和功能名各占一行，获取入口与每个功能都按同样的三列排列 */
      .benefit-table, .benefit-table thead, .benefit-table tbody { display: block; }
      .benefit-table colgroup, .benefit-table thead th:nth-child(-n+2), .benefit-table .benefit-access th { display: none; }
      .benefit-table thead {
        position: sticky;
        top: calc(0px - var(--settings-content-top));
        z-index: var(--st-z-index-dropdown);
        background: var(--benefit-head);
      }
      .benefit-table tr { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); }
      .benefit-table thead th { position: static; display: flex; flex-direction: column; justify-content: flex-end; height: auto; padding: 12px 3px 8px; }
      .benefit-table .benefit-access tr > td { padding: 6px 4px 9px; }
      .benefit-access :is(a, button), .benefit-basic { font-size: 12px; text-wrap: balance; }
      .benefit-access :is(a, button) { padding-inline: 3px; }
      .benefit-tier-name { font-size: 19px; }
      .benefit-table tbody:not(.benefit-access) tr > * { height: auto; padding: 9px 6px; }
      .benefit-table tbody:not(.benefit-access) tr > th {
        grid-column: 1 / -1;
        text-align: start;
        padding-inline: 12px;
        background: var(--st-color-surface-subtle);
        border-inline-end: 0;
        border-radius: 0;
      }
      .benefit-table tbody:not(.benefit-access) tr > .benefit-group { color: var(--st-color-steam-blue); background: var(--benefit-head); }
      .benefit-qualifier { display: inline; margin-inline-start: 4px; }
      .benefit-upcoming td { grid-column: 1 / -1; }
    }
    @container account-benefits (max-width: 440px) {
      .benefit-hero { min-height: 106px; }
      .benefit-hero > div { padding: 14px 0 14px 15px; }
      .benefit-hero h2 { font-size: 21px; }
      .benefit-hero p { font-size: 12px; }
      .benefit-toolbar { gap: 6px 10px; padding: 10px 0; }
      .benefit-tier-level { font-size: 11px; }
      .benefit-current { margin-inline-start: 2px; font-size: 9px; padding-inline: 2px; }
      .benefit-tier-name { font-size: 17px; }
      .benefit-table { font-size: 13px; }
      .benefit-legend { display: none; }
    }
    @container account-benefits (max-width: 360px) {
      .benefit-access :is(a, button) { font-size: 11px; padding-inline: 2px; gap: 3px; }
      .benefit-access .benefit-basic { font-size: 11px; }
      .benefit-table :lang(en).benefit-tier-name { font-size: 14px; }
    }

    .settings-native-layer .benefit-ways { width: min(480px, 100%); }
    .settings-native-layer .benefit-creator { width: min(570px, 100%); }
    .settings-native-layer :is(.benefit-ways, .benefit-creator) .settings-dialog-header {
      height: auto;
      min-height: 60px;
      padding: 12px 20px;
    }
    :is(.benefit-ways, .benefit-creator) .settings-dialog-title {
      display: flex;
      align-items: center;
      gap: 10px;
      line-height: 1.35;
      font-size: 18px;
    }
    :is(.benefit-ways, .benefit-creator) .settings-dialog-title::before {
      content: "";
      flex: none;
      width: 22px;
      height: 22px;
      background: var(--st-color-steam-blue);
      mask: url("../images/tabler/speakerphone.svg") center / contain no-repeat;
    }
    .benefit-ways .settings-dialog-title::before { mask-image: url("../images/tabler/ticket.svg"); }
    .benefit-ways .settings-dialog-actions:empty { display: none; }
    .settings-native-layer .benefit-ways .settings-dialog-message { padding: 10px; }
    .benefit-ways .settings-dialog-message :is(a, button) {
      box-sizing: border-box;
      display: flex;
      align-items: center;
      width: 100%;
      padding: 14px;
      gap: 14px;
      border: none;
      border-radius: 8px;
      background: transparent;
      font: inherit;
      color: var(--st-color-text-muted);
      text-align: start;
      text-decoration: none;
      cursor: pointer;
    }
    .benefit-ways .settings-dialog-message :is(a, button):hover { background: var(--st-color-surface-subtle); }
    .benefit-ways .settings-dialog-message .benefit-icon:first-child { font-size: 19px; color: var(--st-color-steam-blue); }
    .benefit-ways [data-benefit-link="donate"] .benefit-icon:first-child { color: var(--st-color-gold); }
    .benefit-ways .benefit-icon:last-child { margin-inline-start: auto; }
    .benefit-ways strong { font-size: 15px; color: var(--st-color-text-primary); }
    .benefit-ways small { display: block; margin-top: 3px; font-size: 12px; }
    .settings-native-layer .benefit-creator .settings-dialog-message {
      padding: 20px 24px;
      font-size: 13px;
      line-height: 1.65;
      color: var(--st-color-text-secondary);
    }
    .benefit-creator :is(p, h3, dd) { margin: 0; }
    .benefit-creator h3 { font-weight: 600; font-size: 14px; color: var(--st-color-text-primary); }
    .benefit-creator .creator-lead { margin-bottom: 16px; font-size: 14px; }
    .creator-tabs { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; padding: 4px; background: var(--st-color-surface-control); border-radius: 8px; }
    .creator-tabs button, .creator-email {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 7px;
      padding: 0;
      border: none;
      background: transparent;
      color: var(--st-color-steam-blue);
      cursor: pointer;
      font: inherit;
      font-size: 14px;
      font-weight: 600;
    }
    .creator-tabs button { color: var(--st-color-text-muted); min-height: 38px; border-radius: 6px; }
    .creator-tabs button:hover { color: var(--st-color-steam-blue); }
    .creator-tabs button[aria-selected="true"] { color: var(--st-color-steam-blue); background: var(--st-dialog-surface); }
    #creator-rules { margin-top: 18px; }
    #creator-rules ul { padding-inline-start: 17px; display: grid; gap: 5px; margin: 8px 0 16px; }
    #creator-rules li::marker { color: var(--st-color-steam-blue); }
    .creator-reward-heading, .creator-review > div { display: flex; align-items: center; flex-wrap: wrap; gap: 5px 12px; }
    .creator-reward-heading { justify-content: space-between; }
    .creator-reward-heading span, .creator-rewards dt, .creator-bonus { font-size: 12px; color: var(--st-color-text-muted); }
    .creator-rewards {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      text-align: center;
      border-radius: 8px;
      padding: 14px 0;
      margin: 10px 0 8px;
      line-height: 1.4;
      background: var(--st-color-surface-subtle);
    }
    .creator-rewards > div { display: flex; flex-direction: column; gap: 6px; padding-inline: 5px; }
    .creator-rewards > div + div { border-inline-start: 1px solid var(--st-color-border-normal); }
    .creator-rewards dd { color: var(--st-color-steam-blue); font-size: 18px; font-weight: 650; text-wrap: balance; }
    .creator-rewards dd span { display: inline-block; font-size: 14px; font-weight: 550; }
    .creator-rewards:lang(en) dd span { display: block; margin-bottom: 2px; }
    .creator-rewards > div:last-child dd { color: var(--st-color-gold); }
    .creator-review { border-top: 1px solid var(--st-dialog-divider); margin-top: 18px; padding-top: 16px; }
    .creator-review p { margin-top: 5px; }
    .creator-manual:not([hidden]) { display: block; margin-top: 8px; }
    .creator-manual textarea { display: block; box-sizing: border-box; width: 100%; font: inherit; color: inherit; background: var(--st-color-surface-subtle); border: 1px solid var(--st-color-border-normal); border-radius: 6px; padding: 8px; }
    .settings-native-layer .benefit-creator .settings-dialog-actions { align-items: center; padding: 14px 24px; }
    .benefit-creator [role="status"] { font-size: 12px; margin-inline-end: auto; color: var(--st-color-steam-blue); }
    .benefit-creator [role="status"]:empty { position: absolute; width: 1px; height: 1px; overflow: hidden; }
    .benefit-creator .dialog-btn { display: inline-flex; gap: 6px; align-items: center; justify-content: center; text-decoration: none; }
    @media (prefers-reduced-motion: no-preference) {
      .benefit-access :is(a, button) { transition: filter var(--st-motion-fast); }
      .benefit-ways .settings-dialog-message :is(a, button), .creator-tabs button { transition: background-color var(--st-motion-fast), color var(--st-motion-fast); }
    }
    @media (max-width: 540px) {
      .settings-native-layer :is(.benefit-ways, .benefit-creator) .settings-dialog-header { padding: 10px 14px; min-height: 52px; }
      :is(.benefit-ways, .benefit-creator) .settings-dialog-title { font-size: 16px; gap: 6px; }
      .settings-native-layer .benefit-creator .settings-dialog-message { padding: 14px; }
      .benefit-creator .creator-lead { font-size: 13px; margin-bottom: 12px; }
      .creator-tabs button { font-size: 13px; }
      #creator-rules { margin-top: 14px; }
      .creator-rewards { grid-template-columns: 1fr; padding: 3px 10px; text-align: start; }
      .creator-rewards > div { flex-direction: row; justify-content: space-between; align-items: center; padding: 8px 0; }
      .creator-rewards > div + div { border-inline-start: 0; border-top: 1px solid var(--st-dialog-divider); }
      .creator-rewards dt { flex: 0 0 34%; }
      .creator-rewards dd { font-size: 15px; text-align: end; }
      .creator-rewards dd span { font-size: 13px; }
      .settings-native-layer .benefit-creator .settings-dialog-actions { padding: 12px; gap: 8px; }
      .benefit-creator [role="status"] { flex-basis: 100%; }
      .benefit-creator .dialog-btn { flex: 1 1 auto; padding-inline: 6px; font-size: 12px; white-space: normal; height: auto; min-height: 36px; }
    }
  `;

  const api = Object.freeze({ css });
  root.STSettingsAccountStyle = api;

  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);

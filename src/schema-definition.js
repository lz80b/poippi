export const EXISTING_SCHEMA = [
  {
    name: 'Campaigns', sheetId: 0, range: 'A:T', frozenRows: 1,
    headers: ['campaign_id', 'キャンペーン名', '決済手段ID', '攻略状態', 'エントリー', '利用期限', '目標利用額（円）', '確認済対象額（円）', '残り必要額（自動）', '条件・攻略手順', '次のアクション', '公式URL', '情報源・確認状況', '更新日', '還元率（%）', '還元上限', '消化済還元枠', '残り還元枠（自動）', '必要決済額（概算）', '還元単位'],
    dateColumns: ['F', 'N'],
    enums: {
      '攻略状態': ['攻略予定', '攻略中', '条件達成', '付与待ち', '完了', '断念'],
      'エントリー': ['未確認', '未', '済', '不要'],
    },
    formulas: {
      I2: '=IF(OR(A2="",G2="",H2=""),"",MAX(0,G2-H2))',
      R2: '=IF(OR(A2="",P2="",Q2=""),"",MAX(0,P2-Q2))',
      S2: '=IF(OR(A2="",O2="",O2<=0,R2=""),"",ROUNDUP(R2*100/O2,0))',
    },
  },
  {
    name: 'Rewards', sheetId: 101, range: 'A:N', frozenRows: 1,
    headers: ['reward_id', 'campaign_id', '付与先', '単位', '見込額', '見込区分', '付与開始予定', '付与期限予定', '受領額', '受領日', '未受領差額（自動）', '照合状態（自動）', '備考・確認方法', '更新日'],
    dateColumns: ['G', 'H', 'J', 'N'],
    enums: {
      '単位': ['円', 'pt', 'その他'],
      '見込区分': ['上限のみ', '条件未確認', '条件達成', '確定', '取消'],
    },
    formulas: {
      K2: '=IF(OR(A2="",E2="",F2="取消",F2="上限のみ",F2="条件未確認"),"",MAX(0,E2-IF(I2="",0,I2)))',
      L2: '=IF(A2="","",IF(F2="取消","取消",IF(AND(I2<>"",J2<>""),IF(E2="","金額要確認",IF(I2=E2,"受領確認",IF(I2<E2,"一部受領・要照合","金額差異"))),IF(OR(I2<>"",J2<>""),"受領情報不足",IF(AND(H2<>"",TODAY()>H2),"期限超過・要確認",IF(OR(F2="条件達成",F2="確定"),"付与待ち","条件要確認"))))))',
    },
    auxiliaryRanges: ['P:Q'],
  },
  {
    name: 'PaymentMethods', sheetId: 102, range: 'A:H', frozenRows: 1,
    headers: ['method_id', '名称・識別名', '種類', '保有状態', '通常還元率（%）', '利用方針・メモ', '確認状況', '更新日'],
    dateColumns: ['H'], formulas: {},
  },
  {
    name: 'ChargeRoutes', sheetId: 103, range: 'A:I', frozenRows: 1,
    headers: ['route_id', '起点ID', '終点ID', '経路状態', '還元率（%）', '還元確認状態', '最終確認日', '条件・備考', '情報源'],
    dateColumns: ['G'], formulas: {},
    references: { '起点ID': 'PaymentMethods.method_id', '終点ID': 'PaymentMethods.method_id' },
  },
  {
    name: 'SourceState', sheetId: 104, range: 'A:G', frozenRows: 1,
    headers: ['source_id', '情報源', 'URL', '参照範囲', '確認済み項目', '最終確認日', '更新・利用方針'],
    dateColumns: ['F'], formulas: {},
  },
];

export const PLANNED_SHEETS = ['Conditions', 'Transactions'];

export const TASKS_SCHEMA = {
  name: 'Tasks', sheetId: null, range: 'A:K', frozenRows: null,
  optional: true,
  headers: ['task_id', 'campaign_id', 'title', 'task_type', 'status', 'scheduled_date', 'deadline', 'depends_on', 'completed_date', 'notes', 'updated_at'],
  dateColumns: ['F', 'G', 'I', 'K'],
  enums: {
    task_type: ['利用', '設定', '支払い', '確認', '受取', 'その他'],
    status: ['未着手', '進行中', '完了', '保留', '取消'],
  },
  formulas: {},
};

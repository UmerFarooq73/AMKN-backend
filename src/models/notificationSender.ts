import { Sequelize, Model, DataTypes, InferAttributes, InferCreationAttributes, CreationOptional, ForeignKey, NonAttribute } from 'sequelize';
import { Notification } from './notification';
import { Customer } from './customer';
import { Consultant } from './consultant';

export class NotificationSender extends Model<InferAttributes<NotificationSender>, InferCreationAttributes<NotificationSender>> {
  declare notificationSenderId?: CreationOptional<number>;
  declare notificationId: ForeignKey<Notification['notificationId']>;
  declare notification: NonAttribute<Notification>;
  declare customerId?: ForeignKey<Customer['customerId']>;
  declare customer?: NonAttribute<Customer>;
  declare consultantId?: ForeignKey<Consultant['consultantId']>;
  declare consultant?: NonAttribute<Consultant>;
  declare isRead?: CreationOptional<boolean>;
}

export function initializeNotificationSender(sequelize: Sequelize) {
  NotificationSender.init(
    {
      notificationSenderId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      notificationId: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      customerId: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      consultantId: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      isRead: {
        type: DataTypes.BOOLEAN,
        allowNull: true,
        defaultValue: false,
      },
    },
    {
      underscored: true,
      tableName: 'notification_senders',
      sequelize,
    },
  );
}

export function establishRelationsNotificationSender() {
  // ConsultantId fieldType.code : AAA ONETOMANY

  NotificationSender.belongsTo(Consultant, {
    foreignKey: 'consultantId',
    as: 'consultant',
  });

  Consultant.hasMany(NotificationSender, {
    sourceKey: 'consultantId',
    foreignKey: 'consultantId',
    as: 'notificationSenders',
  });

  // CustomerId fieldType.code : AAA ONETOMANY

  NotificationSender.belongsTo(Customer, {
    foreignKey: 'customerId',
    as: 'customer',
  });

  Customer.hasMany(NotificationSender, {
    sourceKey: 'customerId',
    foreignKey: 'customerId',
    as: 'notificationSenders',
  });

  // NotificationId fieldType.code : AAA ONETOMANY

  NotificationSender.belongsTo(Notification, {
    foreignKey: 'notificationId',
    as: 'notification',
  });

  Notification.hasMany(NotificationSender, {
    sourceKey: 'notificationId',
    foreignKey: 'notificationId',
    as: 'notificationSenders',
  });
}
